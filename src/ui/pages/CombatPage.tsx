import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Dices,
  Flame,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Skull,
  Trash2,
  UserPlus,
  Zap,
} from 'lucide-react';
import type {
  EncounterParticipantRecord,
  EncounterRecord,
  InjuryLocation,
  InjuryStatus,
} from '@db/types';
import {
  activateSandevistanInEncounter,
  advanceEncounterTurn,
  applyDamageToParticipant,
  buildParticipantFromCharacter,
  calculateWoundState,
  CORE_NPC_TEMPLATES,
  QUICKHACK_CONDITION_PRESETS,
  rollAllInitiatives,
  rollCriticalInjury,
  SETTING_INFO,
  sortParticipantsByInitiative,
} from '@rules/index';
import { useDatabase } from '@ui/context/DatabaseContext';

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function CombatPage() {
  const { store, ready, revision, notifyMutation } = useDatabase();

  const [newEncounterName, setNewEncounterName] = useState('');
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  // Add PC / Mook / Custom NPC selectors
  const [selectedCharId, setSelectedCharId] = useState('');
  const [selectedNpcId, setSelectedNpcId] = useState(CORE_NPC_TEMPLATES[0].id);
  const [customNpcName, setCustomNpcName] = useState('');
  const [customNpcRef, setCustomNpcRef] = useState('6');
  const [customNpcHp, setCustomNpcHp] = useState('30');
  const [customNpcSp, setCustomNpcSp] = useState('11');

  // Target Damage Panel
  const [damageTargetId, setDamageTargetId] = useState('');
  const [rawDamage, setRawDamage] = useState('14');
  const [damageLocation, setDamageLocation] = useState<InjuryLocation>('body');
  const [aimedHead, setAimedHead] = useState(false);
  const [halfSp, setHalfSp] = useState(false);
  const [armorPiercing, setArmorPiercing] = useState(false);
  const [ignoreArmor, setIgnoreArmor] = useState(false);

  // Conditions / Quickhacks Panel
  const [conditionTargetId, setConditionTargetId] = useState('');
  const [conditionPresetIdx, setConditionPresetIdx] = useState('0');
  const [customConditionLabel, setCustomConditionLabel] = useState('');
  const [conditionRounds, setConditionRounds] = useState('3');

  const encounters = useMemo(() => {
    void revision;
    return ready ? store.encounters.list() : [];
  }, [ready, revision, store]);

  const savedCharacters = useMemo(() => {
    void revision;
    return ready ? store.characters.list() : [];
  }, [ready, revision, store]);

  const activeEncounter: EncounterRecord | null = useMemo(() => {
    if (encounters.length === 0) return null;
    if (selectedEncounterId) {
      const found = encounters.find((e) => e.id === selectedEncounterId);
      if (found) return found;
    }
    return encounters[0];
  }, [encounters, selectedEncounterId]);

  const resolvedCharId = selectedCharId || savedCharacters[0]?.id || '';
  const resolvedDamageTargetId =
    activeEncounter?.participants.some((p) => p.id === damageTargetId)
      ? damageTargetId
      : (activeEncounter?.participants[0]?.id ?? '');
  const resolvedConditionTargetId =
    activeEncounter?.participants.some((p) => p.id === conditionTargetId)
      ? conditionTargetId
      : (activeEncounter?.participants[0]?.id ?? '');

  async function saveEncounterState(
    enc: EncounterRecord,
    participants: EncounterParticipantRecord[],
    round = enc.round,
    activeTurnIndex = enc.activeTurnIndex,
    message?: string,
  ) {
    setFeedback(null);
    await store.encounters.save({
      id: enc.id,
      name: enc.name,
      round,
      activeTurnIndex: participants.length > 0 ? Math.min(activeTurnIndex, participants.length - 1) : 0,
      participants,
    });
    notifyMutation();
    if (message) {
      setFeedback({ kind: 'info', text: message });
    }
  }

  async function handleCreateEncounter(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);
    try {
      const created = await store.encounters.create(newEncounterName || 'Tiroteio em Night City');
      setSelectedEncounterId(created.id);
      setNewEncounterName('');
      notifyMutation();
      setFeedback({ kind: 'info', text: `Encontro "${created.name}" criado.` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao criar encontro.',
      });
    }
  }

  async function handleDeleteEncounter(id: string, name: string) {
    await store.encounters.delete(id);
    if (selectedEncounterId === id) {
      setSelectedEncounterId(null);
    }
    notifyMutation();
    setFeedback({ kind: 'info', text: `Encontro "${name}" excluído.` });
  }

  async function handleImportCharacter() {
    if (!activeEncounter || !resolvedCharId) return;
    const full = store.characters.getById(resolvedCharId);
    if (!full) return;

    const alreadyIn = activeEncounter.participants.some((p) => p.characterId === full.id);
    if (alreadyIn) {
      setFeedback({ kind: 'error', text: `${full.handle} já está neste encontro.` });
      return;
    }

    const base = buildParticipantFromCharacter(full, activeEncounter.id);
    const nextList = sortParticipantsByInitiative([
      ...activeEncounter.participants,
      { ...base, id: makeLocalId('pc') },
    ]);
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      `${full.handle} importado para o encontro.`,
    );
  }

  async function handleAddMookTemplate() {
    if (!activeEncounter) return;
    const tpl = CORE_NPC_TEMPLATES.find((t) => t.id === selectedNpcId);
    if (!tpl) return;

    const existingCount = activeEncounter.participants.filter((p) =>
      p.name.startsWith(tpl.name),
    ).length;
    const displayName = existingCount > 0 ? `${tpl.name} #${existingCount + 1}` : tpl.name;

    const nextParticipant: EncounterParticipantRecord = {
      id: makeLocalId('npc'),
      encounterId: activeEncounter.id,
      characterId: null,
      name: displayName,
      kind: 'npc',
      refStat: tpl.refStat,
      initiative: 0,
      hpCurrent: tpl.hp,
      hpMax: tpl.hp,
      spCurrent: tpl.sp,
      spMax: tpl.sp,
      moveStat: tpl.moveStat,
      hasSandevistan: tpl.hasSandevistan,
      sandevistanUsed: false,
      conditions: [],
      injuries: [],
      weaponSummary: tpl.weaponSummary,
      notes: tpl.tier,
    };

    const nextList = sortParticipantsByInitiative([
      ...activeEncounter.participants,
      nextParticipant,
    ]);
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      `${displayName} adicionado ao encontro.`,
    );
  }

  async function handleAddCustomNpc(event: FormEvent) {
    event.preventDefault();
    if (!activeEncounter || !customNpcName.trim()) return;
    const hp = Math.max(1, Number(customNpcHp) || 25);
    const sp = Math.max(0, Number(customNpcSp) || 0);
    const ref = Math.max(1, Number(customNpcRef) || 6);

    const nextParticipant: EncounterParticipantRecord = {
      id: makeLocalId('npc'),
      encounterId: activeEncounter.id,
      characterId: null,
      name: customNpcName.trim(),
      kind: 'npc',
      refStat: ref,
      initiative: 0,
      hpCurrent: hp,
      hpMax: hp,
      spCurrent: sp,
      spMax: sp,
      moveStat: 5,
      hasSandevistan: false,
      sandevistanUsed: false,
      conditions: [],
      injuries: [],
      weaponSummary: 'Custom NPC',
      notes: 'Custom',
    };

    const nextList = sortParticipantsByInitiative([
      ...activeEncounter.participants,
      nextParticipant,
    ]);
    setCustomNpcName('');
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      `${nextParticipant.name} adicionado.`,
    );
  }

  async function handleRollAllInitiatives() {
    if (!activeEncounter || activeEncounter.participants.length === 0) return;
    const sorted = rollAllInitiatives(activeEncounter.participants);
    await saveEncounterState(
      activeEncounter,
      sorted,
      1,
      0,
      'Iniciativa (REF + 1d10) rolada e fila ordenada!',
    );
  }

  async function handleNextTurn() {
    if (!activeEncounter || activeEncounter.participants.length === 0) return;
    const next = advanceEncounterTurn({
      participants: activeEncounter.participants,
      round: activeEncounter.round,
      activeTurnIndex: activeEncounter.activeTurnIndex,
    });
    const currentActor = next.participants[next.activeTurnIndex];
    await saveEncounterState(
      activeEncounter,
      next.participants,
      next.round,
      next.activeTurnIndex,
      `Rodada ${next.round} · Turno de ${currentActor?.name ?? '—'}.`,
    );
  }

  async function handleActivateSandevistan(participantId: string, name: string) {
    if (!activeEncounter) return;
    const res = activateSandevistanInEncounter(activeEncounter.participants, participantId);
    await saveEncounterState(
      activeEncounter,
      res.participants,
      activeEncounter.round,
      res.nextActiveTurnIndex,
      `Sandevistan ativado! ${name} saltou para o topo da Iniciativa.`,
    );
  }

  async function handleApplyDamage(event: FormEvent) {
    event.preventDefault();
    if (!activeEncounter || !resolvedDamageTargetId) return;
    const target = activeEncounter.participants.find((p) => p.id === resolvedDamageTargetId);
    if (!target) return;

    const result = applyDamageToParticipant(target, {
      rawDamage: Number(rawDamage) || 0,
      location: damageLocation,
      aimedHead: damageLocation === 'head' && aimedHead,
      halfSp,
      armorPiercing,
      ignoreArmor,
    });

    const nextList = activeEncounter.participants.map((p) =>
      p.id === target.id ? result.updated : p,
    );
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      result.hpDamage > 0
        ? `${target.name} sofreu ${result.hpDamage} de dano${result.ablation > 0 ? ` (SP -${result.ablation})` : ''}.`
        : `A armadura de ${target.name} absorveu o dano!`,
    );
  }

  async function handleAddCondition(event: FormEvent) {
    event.preventDefault();
    if (!activeEncounter || !resolvedConditionTargetId) return;
    const preset = QUICKHACK_CONDITION_PRESETS[Number(conditionPresetIdx)];
    const label = customConditionLabel.trim() || preset?.label || 'Condição';
    const rounds = Math.max(1, Number(conditionRounds) || preset?.rounds || 1);

    const nextList = activeEncounter.participants.map((p) =>
      p.id === resolvedConditionTargetId
        ? {
            ...p,
            conditions: [
              ...p.conditions,
              { id: makeLocalId('cond'), label, roundsRemaining: rounds },
            ],
          }
        : p,
    );
    setCustomConditionLabel('');
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      `Efeito "${label}" (${rounds} rd) aplicado.`,
    );
  }

  async function handleRemoveCondition(participantId: string, conditionId: string) {
    if (!activeEncounter) return;
    const nextList = activeEncounter.participants.map((p) =>
      p.id === participantId
        ? { ...p, conditions: p.conditions.filter((c) => c.id !== conditionId) }
        : p,
    );
    await saveEncounterState(activeEncounter, nextList);
  }

  async function handleRollCriticalInjuryForParticipant(
    participantId: string,
    location: InjuryLocation,
  ) {
    if (!activeEncounter) return;
    const rolled = rollCriticalInjury(location);
    if (!rolled.injury) return;
    const inj = rolled.injury;
    const nextList = activeEncounter.participants.map((p) =>
      p.id === participantId
        ? {
            ...p,
            injuries: [
              ...p.injuries,
              {
                id: makeLocalId('inj'),
                injuryId: inj.id,
                name: inj.name,
                location: inj.location,
                effectSummary: inj.effect,
              },
            ],
          }
        : p,
    );
    await saveEncounterState(
      activeEncounter,
      nextList,
      activeEncounter.round,
      activeEncounter.activeTurnIndex,
      `Ferimento Crítico [${rolled.rollTotal}]: ${inj.name} registrado.`,
    );
  }

  async function handleRemoveParticipant(participantId: string) {
    if (!activeEncounter) return;
    const nextList = activeEncounter.participants.filter((p) => p.id !== participantId);
    await saveEncounterState(activeEncounter, nextList);
  }

  async function handleSyncCharactersToSheets() {
    if (!activeEncounter) return;
    let syncedCount = 0;

    for (const p of activeEncounter.participants) {
      if (!p.characterId) continue;
      const char = store.characters.getById(p.characterId);
      if (!char) continue;

      // Update primary equipped armor SP if character has one
      const equippedArmors = char.items.filter(
        (i) => i.itemType === 'armor' && i.equipped && !i.details.isShield,
      );
      const bestArmor =
        equippedArmors.length > 0
          ? equippedArmors.reduce((best, cur) =>
              (cur.spCurrent ?? cur.spMax ?? 0) > (best.spCurrent ?? best.spMax ?? 0) ? cur : best,
            )
          : null;

      const nextItems = bestArmor
        ? char.items.map((item) =>
            item.id === bestArmor.id ? { ...item, spCurrent: p.spCurrent } : item,
          )
        : undefined;

      // Merge any newly added encounter critical injuries
      const existingInjuryKeys = new Set(char.injuries.map((i) => `${i.injuryId}:${i.name}`));
      const newInjuries = p.injuries
        .filter((i) => !existingInjuryKeys.has(`${i.injuryId}:${i.name}`))
        .map((i) => ({
          location: i.location,
          injuryId: i.injuryId,
          name: i.name,
          status: 'active' as InjuryStatus,
          effectSummary: i.effectSummary,
        }));

      await store.characters.update(char.id, {
        currentHp: p.hpCurrent,
        ...(nextItems ? { items: nextItems } : {}),
        ...(newInjuries.length > 0 ? { injuries: [...char.injuries, ...newInjuries] } : {}),
      });
      syncedCount += 1;
    }

    notifyMutation();
    setFeedback({
      kind: 'info',
      text:
        syncedCount > 0
          ? `Sincronizado HP, SP e Ferimentos Críticos para ${syncedCount} ficha(s) de jogador!`
          : 'Nenhum personagem de jogador vinculado neste encontro para sincronizar.',
    });
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Friday Night Firefight · {SETTING_INFO.yearLabel}</p>
          <h1 className="page-title">Combate &amp; Encontros</h1>
          <p className="page-subtitle">
            Rastreador de combate da mesa salvo no SQLite: fila de iniciativa, Sandevistan, dano e
            ablação de SP, Quickhacks ativos e sincronização com as fichas.
          </p>
        </div>

        <form className="inline-form-row" onSubmit={handleCreateEncounter}>
          <input
            type="text"
            className="lifepath-input"
            aria-label="Nome do novo encontro"
            placeholder="Ex: Emboscada Maelstrom..."
            value={newEncounterName}
            onChange={(e) => setNewEncounterName(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={!ready}>
            <Plus size={15} aria-hidden="true" />
            Novo Encontro
          </button>
        </form>
      </div>

      {feedback && (
        <div className={`hud-banner${feedback.kind === 'error' ? ' is-error' : ''}`} role="status">
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Encounter Selector Bar */}
      {encounters.length > 0 && (
        <div className="folder-chips" aria-label="Encontros salvos">
          {encounters.map((enc) => (
            <span
              key={enc.id}
              className={`folder-chip${activeEncounter?.id === enc.id ? ' active' : ''}`}
            >
              <button
                type="button"
                className="folder-chip-label"
                onClick={() => setSelectedEncounterId(enc.id)}
              >
                {enc.name} (Rd {enc.round})
              </button>
              <button
                type="button"
                className="folder-chip-delete"
                aria-label={`Excluir encontro ${enc.name}`}
                onClick={() => void handleDeleteEncounter(enc.id, enc.name)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {!activeEncounter ? (
        <div className="hud-card empty-state">
          <Zap size={26} aria-hidden="true" />
          <h3>Nenhum Encontro Ativo</h3>
          <p className="hud-card-body">
            Digite um nome acima e clique em <strong>Novo Encontro</strong> para iniciar o
            rastreador de iniciativa e combate da mesa.
          </p>
        </div>
      ) : (
        <div className="compendium-stack">
          {/* Encounter Controls Strip */}
          <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
            <div className="hud-card-header">
              <div>
                <h2 className="compendium-section-title">
                  {activeEncounter.name} · Rodada {activeEncounter.round}
                </h2>
                <span className="char-role-line">
                  {activeEncounter.participants.length} combatente(s) · Turno atual:{' '}
                  <strong>
                    {activeEncounter.participants[activeEncounter.activeTurnIndex]?.name ?? '—'}
                  </strong>
                </span>
              </div>

              <div className="header-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={activeEncounter.participants.length === 0}
                  onClick={() => void handleRollAllInitiatives()}
                >
                  <Dices size={14} aria-hidden="true" />
                  Rolar Iniciativa (Todos)
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={activeEncounter.participants.length === 0}
                  onClick={() => void handleNextTurn()}
                >
                  <Play size={14} aria-hidden="true" />
                  Próximo Turno
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={!activeEncounter.participants.some((p) => p.characterId !== null)}
                  onClick={() => void handleSyncCharactersToSheets()}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Sincronizar Fichas (HP/SP)
                </button>
              </div>
            </div>
          </div>

          {/* Add Participants Row: Import PC + Add Mook Template + Custom NPC */}
          <div className="hud-grid">
            <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
              <h3 className="compendium-section-title">
                <UserPlus size={15} aria-hidden="true" /> Importar Personagem Salvo
              </h3>
              {savedCharacters.length === 0 ? (
                <p className="compendium-meta">Nenhuma ficha salva encontrada.</p>
              ) : (
                <div className="inline-form-row">
                  <select
                    className="toolbar-select"
                    style={{ flex: 1 }}
                    aria-label="Selecionar personagem salvo para o encontro"
                    value={resolvedCharId}
                    onChange={(e) => setSelectedCharId(e.target.value)}
                  >
                    {savedCharacters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.handle} ({c.primaryRole} · HP {c.currentHp}/{c.maxHp})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void handleImportCharacter()}
                  >
                    Importar PC
                  </button>
                </div>
              )}
            </article>

            <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
              <h3 className="compendium-section-title">
                <Skull size={15} aria-hidden="true" /> Adicionar Mook / NPC (Core)
              </h3>
              <div className="inline-form-row">
                <select
                  className="toolbar-select"
                  style={{ flex: 1 }}
                  aria-label="Selecionar template de Mook ou NPC"
                  value={selectedNpcId}
                  onChange={(e) => setSelectedNpcId(e.target.value)}
                >
                  {CORE_NPC_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      [{tpl.tier}] {tpl.name} — HP {tpl.hp} · SP {tpl.sp} · REF {tpl.refStat}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleAddMookTemplate()}
                >
                  + Adicionar NPC
                </button>
              </div>
              <form className="inline-form-row" onSubmit={handleAddCustomNpc}>
                <input
                  type="text"
                  className="lifepath-input"
                  style={{ flex: 2 }}
                  aria-label="Nome de NPC customizado"
                  placeholder="NPC customizado..."
                  value={customNpcName}
                  onChange={(e) => setCustomNpcName(e.target.value)}
                />
                <input
                  type="number"
                  className="char-folder-select"
                  style={{ width: '58px' }}
                  aria-label="REF do NPC customizado"
                  title="REF"
                  value={customNpcRef}
                  onChange={(e) => setCustomNpcRef(e.target.value)}
                />
                <input
                  type="number"
                  className="char-folder-select"
                  style={{ width: '62px' }}
                  aria-label="HP do NPC customizado"
                  title="HP"
                  value={customNpcHp}
                  onChange={(e) => setCustomNpcHp(e.target.value)}
                />
                <input
                  type="number"
                  className="char-folder-select"
                  style={{ width: '58px' }}
                  aria-label="SP do NPC customizado"
                  title="SP"
                  value={customNpcSp}
                  onChange={(e) => setCustomNpcSp(e.target.value)}
                />
                <button type="submit" className="ip-upgrade-btn">
                  + Custom
                </button>
              </form>
            </article>
          </div>

          {/* Initiative Queue */}
          <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
            <div className="hud-card-header">
              <h2 className="compendium-section-title">
                <Zap size={16} aria-hidden="true" /> Fila de Iniciativa
              </h2>
              <span className="hud-badge">Ordenação Automática</span>
            </div>

            {activeEncounter.participants.length === 0 ? (
              <p className="compendium-meta">
                Importe jogadores ou adicione Mooks/NPCs acima para começar o combate.
              </p>
            ) : (
              <div className="compendium-stack">
                {activeEncounter.participants.map((p, index) => {
                  const isActiveTurn = index === activeEncounter.activeTurnIndex;
                  const wound = calculateWoundState({
                    currentHp: p.hpCurrent,
                    maxHp: p.hpMax,
                  });

                  return (
                    <article
                      key={p.id}
                      className={`hud-card encounter-row${isActiveTurn ? ' is-active-turn' : ''}`}
                    >
                      <div className="hud-card-header">
                        <div className="sheet-name-row">
                          <span className="hud-badge">INIT {p.initiative}</span>
                          <h3 className="hud-card-title">
                            {isActiveTurn ? '▶ ' : ''}
                            {p.name}
                          </h3>
                          <span className="char-role-line">
                            {p.kind === 'pc' ? 'Jogador' : p.notes || 'NPC'} · REF {p.refStat} ·
                            MOVE {p.moveStat}
                          </span>
                          {p.sandevistanUsed && (
                            <span className="hud-badge">Sandevistan Ativo</span>
                          )}
                        </div>

                        <div className="header-actions">
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '0.32rem 0.6rem', fontSize: '0.75rem' }}
                            aria-label={`Ativar Sandevistan para ${p.name}`}
                            onClick={() => void handleActivateSandevistan(p.id, p.name)}
                          >
                            <Zap size={13} aria-hidden="true" />
                            Ativar Sandevistan
                          </button>
                          <button
                            type="button"
                            className="ip-upgrade-btn"
                            onClick={() => void handleRollCriticalInjuryForParticipant(p.id, 'body')}
                          >
                            <Flame size={12} aria-hidden="true" /> +Crítico Corpo
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            aria-label={`Remover ${p.name} do encontro`}
                            onClick={() => void handleRemoveParticipant(p.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="derived-strip" style={{ marginBottom: 0 }}>
                        <div>
                          <span>HP ({wound.label})</span>
                          <strong>
                            {p.hpCurrent}/{p.hpMax}
                          </strong>
                        </div>
                        <div>
                          <span>Armadura (SP)</span>
                          <strong>
                            SP {p.spCurrent}/{p.spMax}
                          </strong>
                        </div>
                        <div>
                          <span>Equipamento</span>
                          <strong style={{ fontSize: '0.84rem' }}>{p.weaponSummary || '—'}</strong>
                        </div>
                      </div>

                      {(p.conditions.length > 0 || p.injuries.length > 0) && (
                        <div className="compendium-tags">
                          {p.conditions.map((cond) => (
                            <span key={cond.id} className="tag-highlight">
                              {cond.label} ({cond.roundsRemaining} rd){' '}
                              <button
                                type="button"
                                className="folder-chip-delete"
                                aria-label={`Remover efeito ${cond.label}`}
                                onClick={() => void handleRemoveCondition(p.id, cond.id)}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          {p.injuries.map((inj) => (
                            <span key={inj.id}>
                              Crítico ({inj.location === 'head' ? 'Cabeça' : 'Corpo'}): {inj.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Tools: Damage & Ablation Calculator + Active Conditions / Quickhacks */}
          {activeEncounter.participants.length > 0 && (
            <div className="hud-grid">
              <form
                className="hud-panel form-panel"
                style={{ marginBottom: 0 }}
                onSubmit={handleApplyDamage}
              >
                <h3 className="compendium-section-title">
                  <Shield size={15} aria-hidden="true" /> Aplicar Dano &amp; Ablação de SP
                </h3>

                <div className="form-grid">
                  <label className="form-field">
                    <span>Alvo</span>
                    <select
                      aria-label="Alvo do dano no encontro"
                      value={resolvedDamageTargetId}
                      onChange={(e) => setDamageTargetId(e.target.value)}
                    >
                      {activeEncounter.participants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (HP {p.hpCurrent}/{p.hpMax} · SP {p.spCurrent})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Dano Bruto</span>
                    <input
                      type="number"
                      min={0}
                      aria-label="Dano bruto no encontro"
                      value={rawDamage}
                      onChange={(e) => setRawDamage(e.target.value)}
                    />
                  </label>

                  <label className="form-field">
                    <span>Local</span>
                    <select
                      aria-label="Local do dano no encontro"
                      value={damageLocation}
                      onChange={(e) => {
                        const loc = e.target.value as InjuryLocation;
                        setDamageLocation(loc);
                        setAimedHead(loc === 'head');
                      }}
                    >
                      <option value="body">Corpo</option>
                      <option value="head">Cabeça (×2 Mirado)</option>
                    </select>
                  </label>
                </div>

                <div className="combat-flags-grid">
                  <label className="inline-check">
                    <input
                      type="checkbox"
                      checked={halfSp}
                      onChange={(e) => setHalfSp(e.target.checked)}
                    />
                    <span>Melee / Tech (½ SP)</span>
                  </label>
                  <label className="inline-check">
                    <input
                      type="checkbox"
                      checked={armorPiercing}
                      onChange={(e) => setArmorPiercing(e.target.checked)}
                    />
                    <span>AP (-2 SP)</span>
                  </label>
                  <label className="inline-check">
                    <input
                      type="checkbox"
                      checked={ignoreArmor}
                      onChange={(e) => setIgnoreArmor(e.target.checked)}
                    />
                    <span>Ignora Armadura</span>
                  </label>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn-primary">
                    <Activity size={14} aria-hidden="true" />
                    Aplicar Dano no Alvo
                  </button>
                </div>
              </form>

              <form
                className="hud-panel form-panel"
                style={{ marginBottom: 0 }}
                onSubmit={handleAddCondition}
              >
                <h3 className="compendium-section-title">
                  <Flame size={15} aria-hidden="true" /> Quickhacks &amp; Condições Ativas
                </h3>

                <div className="form-grid">
                  <label className="form-field">
                    <span>Combatente</span>
                    <select
                      aria-label="Alvo da condição no encontro"
                      value={resolvedConditionTargetId}
                      onChange={(e) => setConditionTargetId(e.target.value)}
                    >
                      {activeEncounter.participants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Preset Quickhack / Efeito</span>
                    <select
                      aria-label="Preset de Quickhack ou condição"
                      value={conditionPresetIdx}
                      onChange={(e) => {
                        setConditionPresetIdx(e.target.value);
                        const preset = QUICKHACK_CONDITION_PRESETS[Number(e.target.value)];
                        if (preset) setConditionRounds(String(preset.rounds));
                      }}
                    >
                      {QUICKHACK_CONDITION_PRESETS.map((preset, idx) => (
                        <option key={preset.label} value={String(idx)}>
                          {preset.label} ({preset.rounds} rd)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="form-field">
                    <span>Duração (Rodadas)</span>
                    <input
                      type="number"
                      min={1}
                      aria-label="Rodadas da condição"
                      value={conditionRounds}
                      onChange={(e) => setConditionRounds(e.target.value)}
                    />
                  </label>
                </div>

                <label className="form-field">
                  <span>Ou efeito customizado (opcional)</span>
                  <input
                    type="text"
                    aria-label="Nome de condição customizada"
                    placeholder="Deixe vazio para usar o preset acima..."
                    value={customConditionLabel}
                    onChange={(e) => setCustomConditionLabel(e.target.value)}
                  />
                </label>

                <div className="form-actions">
                  <button type="submit" className="btn-secondary">
                    <Plus size={14} aria-hidden="true" />
                    Aplicar Efeito
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

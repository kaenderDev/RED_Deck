import { useMemo, useState } from 'react';
import {
  Cpu,
  Dices,
  Flame,
  Layers,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  COMPENDIUM,
  type CyberdeckDefinition,
  type CyberdeckHardwareDefinition,
  type ProgramDefinition,
  type QuickhackDefinition,
} from '@data/index';
import type { CharacterCyberwareRecord, CharacterNetrunningRecord } from '@db/types';
import {
  computeNetrunningOverview,
  getQuickhackDuration,
  getTargetQuickhackPasswalls,
  isProgramDerezzed,
  validateAddHardware,
  validateAddProgram,
  validateCyberdeckChange,
} from '@rules/index';

interface NetrunningSheetTabProps {
  interfaceRank: number;
  willValue: number;
  concentrationLevel: number;
  cyberware: CharacterCyberwareRecord[];
  netrunning: CharacterNetrunningRecord[];
  onSetCyberdeck: (deck: CyberdeckDefinition | null) => Promise<void>;
  onAddProgram: (prog: ProgramDefinition) => Promise<void>;
  onAddHardware: (hw: CyberdeckHardwareDefinition) => Promise<void>;
  onToggleProgramActive: (entryId: string) => Promise<void>;
  onAdjustProgramRez: (entryId: string, nextRez: number) => Promise<void>;
  onRemoveNetrunningEntry: (entryId: string, name: string) => Promise<void>;
  onRollNetAction: (params: { label: string; statValue: number; modifier?: number; dv?: number }) => void;
  onRollNetDamage: (diceCount: number, label: string) => void;
}

const NET_ACTIONS_QUICK = [
  { id: 'jack-in', label: 'Jack In (vs WILL + 1d10)', booster: null },
  { id: 'scanner', label: 'Scanner (NET Action)', booster: null },
  { id: 'pathfinder', label: 'Pathfinder', booster: 'pathfinder' },
  { id: 'breach', label: 'Breach / Backdoor', booster: 'breach' },
  { id: 'slide', label: 'Slide', booster: null },
  { id: 'speed', label: 'Speed (vs Black ICE)', booster: 'speed' },
  { id: 'zap', label: 'Zap (Ataque)', booster: null },
  { id: 'cloak', label: 'Cloak', booster: 'cloak' },
  { id: 'control', label: 'Control Node', booster: null },
  { id: 'eye-dee', label: 'Eye-Dee', booster: null },
  { id: 'virus', label: 'Virus', booster: null },
] as const;

const PROGRAM_MAP = new Map(COMPENDIUM.programs.map((p) => [p.id, p]));
const HARDWARE_MAP = new Map(COMPENDIUM.cyberdeckHardware.map((h) => [h.id, h]));

export function NetrunningSheetTab({
  interfaceRank,
  willValue,
  concentrationLevel,
  cyberware,
  netrunning,
  onSetCyberdeck,
  onAddProgram,
  onAddHardware,
  onToggleProgramActive,
  onAdjustProgramRez,
  onRemoveNetrunningEntry,
  onRollNetAction,
  onRollNetDamage,
}: NetrunningSheetTabProps) {
  const [directConnection, setDirectConnection] = useState(false);
  const [showLockedQuickhacks, setShowLockedQuickhacks] = useState(false);
  const [targetSelfIceCount, setTargetSelfIceCount] = useState(0);
  const [jackedIn, setJackedIn] = useState(false);
  const [passwallsBreached, setPasswallsBreached] = useState(0);
  const [deckWarning, setDeckWarning] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState(COMPENDIUM.programs[0].id);
  const [selectedHardwareId, setSelectedHardwareId] = useState(COMPENDIUM.cyberdeckHardware[0].id);

  const overview = useMemo(
    () =>
      computeNetrunningOverview({
        interfaceRank,
        cyberware,
        netrunning,
      }),
    [interfaceRank, cyberware, netrunning],
  );

  const targetPasswallPlan = useMemo(
    () =>
      getTargetQuickhackPasswalls({
        targetSelfIceCount,
        interfaceRank,
        directConnection,
      }),
    [targetSelfIceCount, interfaceRank, directConnection],
  );

  const currentDeck = netrunning.find((e) => e.entryType === 'cyberdeck') ?? null;
  const loadedPrograms = netrunning.filter((e) => e.entryType === 'program');
  const loadedHardware = netrunning.filter((e) => e.entryType === 'hardware');

  const visibleQuickhacks = useMemo(
    () =>
      COMPENDIUM.quickhacks.filter(
        (qh) => showLockedQuickhacks || qh.requiredInterfaceRank <= interfaceRank,
      ),
    [showLockedQuickhacks, interfaceRank],
  );

  const selectedProgram = COMPENDIUM.programs.find((p) => p.id === selectedProgramId);
  const selectedHardware = COMPENDIUM.cyberdeckHardware.find((h) => h.id === selectedHardwareId);

  const programValidation = selectedProgram
    ? validateAddProgram(netrunning, cyberware, selectedProgram)
    : { allowed: false, reason: 'Selecione um programa.' };
  const hardwareValidation = selectedHardware
    ? validateAddHardware(netrunning, cyberware, selectedHardware)
    : { allowed: false, reason: 'Selecione um hardware.' };

  const activeEffectBadges = useMemo(() => {
    const badges: string[] = [];
    if (overview.boosters.breach > 0) badges.push(`Breach +${overview.boosters.breach}`);
    if (overview.boosters.pathfinder > 0) badges.push(`Pathfinder +${overview.boosters.pathfinder}`);
    if (overview.boosters.cloak > 0) badges.push(`Cloak +${overview.boosters.cloak}`);
    if (overview.boosters.speed > 0) badges.push(`Speed +${overview.boosters.speed}`);
    if (overview.boosters.armorReduction > 0) {
      badges.push(`Armor (-${overview.boosters.armorReduction} dano cerebral)`);
    }
    if (overview.boosters.flakActive) badges.push('Flak (ATK Black ICE = 0)');
    if (overview.boosters.shieldActive) badges.push('Shield (bloqueia 1º dano)');
    if (overview.boosters.hasRangeUpgrade) badges.push('Range Upgrade (8m)');
    if (overview.boosters.hasKrashBarrier) badges.push('KRASH Barrier');
    if (overview.boosters.hasInsulatedWiring) badges.push('Insulated Wiring');
    if (overview.boosters.hasHardenedCircuitry) badges.push('Hardened Circuitry');
    if (overview.boosters.hasBackupDrive) badges.push('Backup Drive');
    if (overview.boosters.hasDnaLock) badges.push('DNA Lock');
    return badges;
  }, [overview.boosters]);

  function handleDeckSelection(nextDeckId: string) {
    const nextDeck = COMPENDIUM.cyberdecks.find((d) => d.id === nextDeckId) ?? null;
    const validation = validateCyberdeckChange(netrunning, cyberware, nextDeck);
    if (!validation.allowed) {
      setDeckWarning(validation.reason ?? 'Capacidade de slots insuficiente.');
      return;
    }
    setDeckWarning(null);
    void onSetCyberdeck(nextDeck);
  }

  function handleJackInQuickhack() {
    setJackedIn(true);
    setPasswallsBreached(0);
    onRollNetAction({
      label: directConnection
        ? 'Quickhack · Jack In (Conexão Direta vs WILL + 1d10)'
        : 'Quickhack · Jack In (Neuroport vs WILL + 1d10)',
      statValue: interfaceRank,
    });
  }

  function handleJackOut() {
    setJackedIn(false);
    setPasswallsBreached(0);
  }

  function handleBreachTargetPasswall() {
    if (targetPasswallPlan.passwallDv === null) return;
    setPasswallsBreached((prev) => Math.min(targetPasswallPlan.passwallCount, prev + 1));
    onRollNetAction({
      label: `Quickhack · Breach Passwall (DV${targetPasswallPlan.passwallDv})`,
      statValue: interfaceRank,
      modifier: overview.boosters.breach,
      dv: targetPasswallPlan.passwallDv,
    });
  }

  function handleRollQuickhack(qh: QuickhackDefinition) {
    onRollNetAction({
      label: `Quickhack: ${qh.name} (${qh.tier} · DV${qh.dv})`,
      statValue: interfaceRank,
      dv: qh.dv,
    });
  }

  const remainingPasswalls = targetPasswallPlan.autoBypassed
    ? 0
    : Math.max(0, targetPasswallPlan.passwallCount - passwallsBreached);

  return (
    <div className="compendium-stack">
      {/* Top Telemetry Strip */}
      <div className="derived-strip" style={{ marginBottom: 0 }}>
        <div>
          <span>Interface</span>
          <strong>{interfaceRank > 0 ? `Rank ${interfaceRank}` : 'Não é Netrunner'}</strong>
        </div>
        <div>
          <span>NET Actions</span>
          <strong>
            {directConnection ? overview.directConnectionNetActions : overview.netActionsPerTurn} /
            turno
          </strong>
        </div>
        <div>
          <span>Alcance Quickhack</span>
          <strong>{directConnection ? 'Direto (≤ 2m)' : `${overview.quickhackRangeMeters}m`}</strong>
        </div>
        <div>
          <span>Alcance Rede</span>
          <strong>{overview.netArchRangeMeters}m</strong>
        </div>
        <div>
          <span>Firewall Base</span>
          <strong>
            {interfaceRank >= 3 ? 'Auto-Bypass' : interfaceRank > 0 ? 'Teste DV6' : '—'}
          </strong>
        </div>
        <div>
          <span>Slots Cyberdeck</span>
          <strong>
            {overview.slots.totalUsedOnDeck}/{overview.slots.deckBaseSlots}
            {overview.slots.exDiskHardwareSlots > 0
              ? ` (+${overview.slots.exDiskHardwareSlots} Ex-Disk)`
              : ''}
          </strong>
        </div>
      </div>

      {/* Active Boosters, Defenders & Hardware summary */}
      {activeEffectBadges.length > 0 && (
        <div className="hud-panel" style={{ padding: '0.65rem 0.9rem' }}>
          <div className="compendium-tags">
            {activeEffectBadges.map((badge) => (
              <span key={badge} className="tag-highlight">
                {badge}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Own Neuroport Defense Architecture + Eject Defense */}
      <div className="hud-grid">
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Shield size={16} aria-hidden="true" /> Arquitetura do Seu Neuroport
            </h2>
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                onRollNetAction({
                  label: 'Ejetar Invasor (WILL + Concentration)',
                  statValue: willValue + concentrationLevel,
                })
              }
            >
              <Dices size={14} aria-hidden="true" />
              Ejetar Invasor ({willValue + concentrationLevel})
            </button>
          </div>

          {overview.neuroportArchitecture.length === 0 ? (
            <p className="compendium-meta">
              Sem Neuroport instalado — imune a Quickhacking remoto, mas sem acesso a recursos
              neurais de 2077.
            </p>
          ) : (
            <div className="neuroport-floors">
              {overview.neuroportArchitecture.map((floor) => (
                <div key={`${floor.floor}-${floor.label}`} className="neuroport-floor-row">
                  <span className="hud-badge">Andar {floor.floor}</span>
                  <strong>{floor.label}</strong>
                  <span className="char-role-line">
                    {floor.dv !== null ? `DV${floor.dv}` : 'Combate NET'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* NET Actions Quick Roller */}
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Wifi size={16} aria-hidden="true" /> Ações de Rede (Interface)
            </h2>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={directConnection}
                onChange={(e) => setDirectConnection(e.target.checked)}
              />
              <span>
                Conexão Direta (+
                {Math.max(1, overview.directConnectionNetActions - overview.netActionsPerTurn)} NET
                Action · ignora Passwalls)
              </span>
            </label>
          </div>

          {interfaceRank <= 0 ? (
            <p className="compendium-meta">
              Ações de Rede e Quickhacking exigem a Role <strong>Netrunner</strong> (Interface Rank
              1+).
            </p>
          ) : (
            <div className="header-actions">
              {NET_ACTIONS_QUICK.map((act) => {
                const boosterBonus =
                  act.booster === 'breach'
                    ? overview.boosters.breach
                    : act.booster === 'pathfinder'
                      ? overview.boosters.pathfinder
                      : act.booster === 'cloak'
                        ? overview.boosters.cloak
                        : act.booster === 'speed'
                          ? overview.boosters.speed
                          : 0;
                return (
                  <button
                    key={act.id}
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
                    onClick={() => {
                      if (act.id === 'jack-in') {
                        setJackedIn(true);
                      }
                      onRollNetAction({
                        label: act.label,
                        statValue: interfaceRank,
                        modifier: boosterBonus,
                      });
                    }}
                  >
                    <Dices size={13} aria-hidden="true" />
                    {act.label}
                    {boosterBonus > 0 ? ` (+${boosterBonus})` : ''}
                  </button>
                );
              })}

              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
                onClick={() => onRollNetDamage(1, 'Zap (Dano Cerebral 1d6)')}
              >
                <Flame size={13} aria-hidden="true" />
                Zap (1d6 dano)
              </button>

              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
                disabled={!jackedIn}
                onClick={handleJackOut}
              >
                <LogOut size={13} aria-hidden="true" />
                Jack Out (Seguro)
              </button>
            </div>
          )}
        </article>
      </div>

      {/* Quickhacking Panel (2077) with Guided 3-Step Flow */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Zap size={16} aria-hidden="true" /> Quickhacking (2077)
          </h2>
          <div className="header-actions">
            {jackedIn && <span className="hud-badge">Conectado ao Alvo</span>}
            <label className="inline-check">
              <input
                type="checkbox"
                checked={showLockedQuickhacks}
                onChange={(e) => setShowLockedQuickhacks(e.target.checked)}
              />
              <span>Mostrar bloqueados</span>
            </label>
          </div>
        </div>

        {/* Guided Flow: Step 1 Jack In -> Step 2 Breach Passwalls -> Step 3 Fire Quickhack */}
        {interfaceRank > 0 && (
          <div className="quickhack-flow-grid">
            <div className="quickhack-flow-step">
              <div className="hud-card-header">
                <span className="hud-badge">1. Jack In</span>
                <span className="char-role-line">Interface + 1d10 vs WILL + 1d10</span>
              </div>
              <label className="form-field">
                <span>Defesa do Neuroport Alvo</span>
                <select
                  className="toolbar-select"
                  aria-label="Self-ICE do alvo"
                  value={targetSelfIceCount}
                  onChange={(e) => {
                    setTargetSelfIceCount(Number(e.target.value));
                    setPasswallsBreached(0);
                  }}
                >
                  <option value={0}>Sem Self-ICE (Firewall Base DV6)</option>
                  <option value={1}>1× Self-ICE (1 Passwall DV6)</option>
                  <option value={2}>2× Self-ICE (2 Passwalls DV8)</option>
                  <option value={3}>3× Self-ICE (3 Passwalls DV10)</option>
                </select>
              </label>
              <div className="header-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleJackInQuickhack}
                >
                  <Dices size={14} aria-hidden="true" />
                  1. Jack In no Alvo
                </button>
                {jackedIn && (
                  <button type="button" className="btn-secondary" onClick={handleJackOut}>
                    <LogOut size={13} aria-hidden="true" />
                    Desconectar
                  </button>
                )}
              </div>
            </div>

            <div className="quickhack-flow-step">
              <div className="hud-card-header">
                <span className="hud-badge">2. Breach Passwalls</span>
                <span className="char-role-line">
                  {remainingPasswalls === 0
                    ? 'Acesso liberado'
                    : `${remainingPasswalls} restante(s)`}
                </span>
              </div>
              <p className="compendium-meta">{targetPasswallPlan.summary}</p>
              <div className="header-actions">
                {targetPasswallPlan.autoBypassed ? (
                  <span className="hud-badge">
                    {targetPasswallPlan.ignoredByDirectConnection
                      ? 'Ignorado (Conexão Direta)'
                      : 'Auto-Bypass (Rank 3+)'}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleBreachTargetPasswall}
                  >
                    <Dices size={14} aria-hidden="true" />
                    2. Breach Passwall (DV{targetPasswallPlan.passwallDv}
                    {overview.boosters.breach > 0 ? ` · +${overview.boosters.breach}` : ''})
                  </button>
                )}
              </div>
            </div>

            <div className="quickhack-flow-step">
              <div className="hud-card-header">
                <span className="hud-badge">3. Disparar Quickhack</span>
                <span className="char-role-line">Interface + 1d10 vs DV</span>
              </div>
              <p className="compendium-meta">
                Escolha abaixo 1 dos 11 Quickhacks oficiais liberados para seu Rank de Interface (
                {interfaceRank >= 4
                  ? 'Simple a Advanced'
                  : interfaceRank === 3
                    ? 'Simple a Difficult'
                    : interfaceRank === 2
                      ? 'Simple e Standard'
                      : 'Simple'}
                ).
              </p>
            </div>
          </div>
        )}

        {visibleQuickhacks.length === 0 ? (
          <p className="compendium-meta">
            Nenhum Quickhack liberado (requer Netrunner Interface Rank 1+). Marque &ldquo;Mostrar
            bloqueados&rdquo; para consultar a lista completa.
          </p>
        ) : (
          <div className="hud-grid">
            {visibleQuickhacks.map((qh) => {
              const locked = interfaceRank < qh.requiredInterfaceRank;
              const duration = getQuickhackDuration(qh.id);
              return (
                <article key={qh.id} className="hud-card">
                  <div className="hud-card-header">
                    <h3 className="hud-card-title">{qh.name}</h3>
                    <span className="hud-badge">
                      {qh.tier} · DV{qh.dv}
                    </span>
                  </div>
                  <p className="char-role-line">Duração: {duration}</p>
                  <p className="hud-card-body">{qh.effect}</p>
                  <div className="form-actions">
                    <button
                      type="button"
                      className={locked ? 'btn-secondary' : 'btn-primary'}
                      disabled={locked}
                      aria-label={`Executar Quickhack ${qh.name}`}
                      onClick={() => handleRollQuickhack(qh)}
                    >
                      {locked ? (
                        <>
                          <Lock size={13} aria-hidden="true" /> Requer Rank {qh.requiredInterfaceRank}
                        </>
                      ) : (
                        <>
                          <Dices size={14} aria-hidden="true" /> Executar (DV{qh.dv})
                        </>
                      )}
                    </button>
                    {!locked && qh.id === 'qh-synapse-burnout' && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => onRollNetDamage(3, 'Synapse Burnout (3d6 dano direto)')}
                      >
                        <Flame size={13} aria-hidden="true" /> 3d6 Dano
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Cyberdeck Manager (Deck, Programs with REZ, and Hardware) */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Cpu size={16} aria-hidden="true" /> Cyberdeck, Programas &amp; Hardware
          </h2>
          <span className="hud-badge">
            {currentDeck
              ? `${currentDeck.name} (${overview.slots.availableDeckSlots} livres)`
              : 'Sem Deck'}
          </span>
        </div>

        {deckWarning && (
          <div className="hud-banner is-error" role="alert">
            <span>{deckWarning}</span>
          </div>
        )}

        <div className="inline-form-row">
          <select
            className="toolbar-select"
            style={{ flex: 1 }}
            aria-label="Selecionar modelo de Cyberdeck"
            value={currentDeck?.itemId ?? ''}
            onChange={(e) => handleDeckSelection(e.target.value)}
          >
            <option value="">Nenhum Cyberdeck equipado</option>
            {COMPENDIUM.cyberdecks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name} — {deck.totalSlots} slots ({deck.cost} eb)
              </option>
            ))}
          </select>
        </div>

        {currentDeck && (
          <>
            {/* Add Program & Hardware controls */}
            <div className="hud-grid">
              <div className="inline-form-row">
                <select
                  className="toolbar-select"
                  style={{ flex: 1 }}
                  aria-label="Escolher programa para instalar"
                  value={selectedProgramId}
                  onChange={(e) => setSelectedProgramId(e.target.value)}
                >
                  {COMPENDIUM.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.programClass}] {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!programValidation.allowed}
                  title={programValidation.reason}
                  onClick={() => {
                    if (!selectedProgram || !programValidation.allowed) return;
                    setDeckWarning(null);
                    void onAddProgram(selectedProgram);
                  }}
                >
                  <Plus size={14} aria-hidden="true" />
                  Programa
                </button>
              </div>

              <div className="inline-form-row">
                <select
                  className="toolbar-select"
                  style={{ flex: 1 }}
                  aria-label="Escolher hardware para instalar"
                  value={selectedHardwareId}
                  onChange={(e) => setSelectedHardwareId(e.target.value)}
                >
                  {COMPENDIUM.cyberdeckHardware.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.slotsRequired} slot{h.slotsRequired > 1 ? 's' : ''})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={!hardwareValidation.allowed}
                  title={hardwareValidation.reason}
                  onClick={() => {
                    if (!selectedHardware || !hardwareValidation.allowed) return;
                    setDeckWarning(null);
                    void onAddHardware(selectedHardware);
                  }}
                >
                  <Layers size={14} aria-hidden="true" />
                  Hardware
                </button>
              </div>
            </div>

            {(!programValidation.allowed || !hardwareValidation.allowed) && (
              <p className="compendium-meta">
                {!programValidation.allowed
                  ? programValidation.reason
                  : hardwareValidation.reason}
              </p>
            )}

            {/* Loaded Programs */}
            {loadedPrograms.length > 0 && (
              <div className="skill-editor-grid">
                {loadedPrograms.map((prog) => {
                  const def = PROGRAM_MAP.get(prog.itemId);
                  const derezzed = isProgramDerezzed(prog);
                  const isAttacker = prog.tier === 'Attacker';
                  const atkBonus = def?.atk ?? 0;

                  return (
                    <div key={prog.id} className="skill-row-card sheet-skill-card">
                      <div className="skill-row-info">
                        <strong>
                          {prog.name}
                          {derezzed ? ' (Derezzed)' : ''}
                        </strong>
                        <span className="char-role-line">
                          {prog.tier ?? 'Programa'}
                          {def?.atk ? ` · ATK +${def.atk}` : ''}
                          {def?.per !== undefined ? ` · PER ${def.per} SPD ${def.spd} ATK ${def.atk} DEF ${def.def}` : ''}
                          {prog.rezMax !== null && prog.rezMax > 0
                            ? ` · REZ ${prog.rezCurrent ?? prog.rezMax}/${prog.rezMax}`
                            : ''}
                        </span>
                        {def?.effect && <span className="compendium-meta">{def.effect}</span>}
                      </div>

                      <div className="sheet-skill-actions">
                        {isAttacker && interfaceRank > 0 && (
                          <button
                            type="button"
                            className="ip-upgrade-btn"
                            aria-label={`Atacar com programa ${prog.name}`}
                            onClick={() =>
                              onRollNetAction({
                                label: `Programa Attacker: ${prog.name}`,
                                statValue: interfaceRank,
                                modifier: atkBonus,
                              })
                            }
                          >
                            <Dices size={12} aria-hidden="true" />
                            Atacar{atkBonus > 0 ? ` (+${atkBonus})` : ''}
                          </button>
                        )}

                        <button
                          type="button"
                          className={prog.active && !derezzed ? 'ip-upgrade-btn' : 'btn-secondary'}
                          style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                          onClick={() => void onToggleProgramActive(prog.id)}
                        >
                          {derezzed ? 'Derezzed' : prog.active ? 'Ativo' : 'Inativo'}
                        </button>

                        {prog.rezMax !== null && prog.rezMax > 0 && (
                          <div className="mini-step" title="REZ atual">
                            <button
                              type="button"
                              aria-label={`Reduzir REZ de ${prog.name}`}
                              onClick={() =>
                                void onAdjustProgramRez(
                                  prog.id,
                                  Math.max(0, (prog.rezCurrent ?? prog.rezMax!) - 1),
                                )
                              }
                            >
                              −
                            </button>
                            <span>{prog.rezCurrent ?? prog.rezMax}</span>
                            <button
                              type="button"
                              aria-label={`Aumentar REZ de ${prog.name}`}
                              onClick={() =>
                                void onAdjustProgramRez(
                                  prog.id,
                                  Math.min(prog.rezMax!, (prog.rezCurrent ?? prog.rezMax!) + 1),
                                )
                              }
                            >
                              +
                            </button>
                            <button
                              type="button"
                              aria-label={`Restaurar REZ de ${prog.name}`}
                              onClick={() => void onAdjustProgramRez(prog.id, prog.rezMax!)}
                            >
                              <RotateCcw size={11} aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Remover ${prog.name}`}
                          onClick={() => {
                            setDeckWarning(null);
                            void onRemoveNetrunningEntry(prog.id, prog.name);
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Loaded Hardware */}
            {loadedHardware.length > 0 && (
              <div className="skill-editor-grid">
                {loadedHardware.map((hw) => {
                  const def = HARDWARE_MAP.get(hw.itemId);
                  return (
                    <div key={hw.id} className="skill-row-card">
                      <div className="skill-row-info">
                        <strong>{hw.name}</strong>
                        <span className="char-role-line">
                          Hardware de Cyberdeck
                          {def ? ` · ${def.slotsRequired} slot${def.slotsRequired > 1 ? 's' : ''}` : ''}
                        </span>
                        {def?.effect && <span className="compendium-meta">{def.effect}</span>}
                      </div>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Remover ${hw.name}`}
                        onClick={() => {
                          setDeckWarning(null);
                          void onRemoveNetrunningEntry(hw.id, hw.name);
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

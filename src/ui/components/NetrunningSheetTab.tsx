import { useMemo, useState } from 'react';
import {
  Cpu,
  Dices,
  Layers,
  Lock,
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
import { computeNetrunningOverview } from '@rules/index';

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
}

const NET_ACTIONS_QUICK = [
  { id: 'jack-in', label: 'Jack In (vs WILL + 1d10)', booster: null },
  { id: 'scanner', label: 'Scanner (NET Action)', booster: null },
  { id: 'breach', label: 'Breach / Backdoor', booster: 'breach' },
  { id: 'pathfinder', label: 'Pathfinder', booster: 'pathfinder' },
  { id: 'cloak', label: 'Cloak', booster: 'cloak' },
  { id: 'slide', label: 'Slide', booster: null },
  { id: 'zap', label: 'Zap (1d6 dano)', booster: null },
  { id: 'control', label: 'Control Node', booster: null },
  { id: 'eye-dee', label: 'Eye-Dee', booster: null },
  { id: 'virus', label: 'Virus', booster: null },
] as const;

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
}: NetrunningSheetTabProps) {
  const [directConnection, setDirectConnection] = useState(false);
  const [showLockedQuickhacks, setShowLockedQuickhacks] = useState(false);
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

  const canAddProgram = Boolean(
    selectedProgram && overview.slots.deckBaseSlots > 0 && overview.slots.availableDeckSlots >= 1,
  );
  const canAddHardware = Boolean(
    selectedHardware &&
      overview.slots.deckBaseSlots > 0 &&
      overview.slots.availableHardwareSlots >= selectedHardware.slotsRequired,
  );

  function handleRollQuickhack(qh: QuickhackDefinition) {
    onRollNetAction({
      label: `Quickhack: ${qh.name} (${qh.tier} · DV${qh.dv})`,
      statValue: interfaceRank,
      dv: qh.dv,
    });
  }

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
              <span>Conexão Direta (+1 NET Action · ignora Passwalls)</span>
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
                        : 0;
                return (
                  <button
                    key={act.id}
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
                    onClick={() =>
                      onRollNetAction({
                        label: act.label,
                        statValue: interfaceRank,
                        modifier: boosterBonus,
                      })
                    }
                  >
                    <Dices size={13} aria-hidden="true" />
                    {act.label}
                    {boosterBonus > 0 ? ` (+${boosterBonus})` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </article>
      </div>

      {/* Quickhacking Panel (2077) */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Zap size={16} aria-hidden="true" /> Quickhacking (2077)
          </h2>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={showLockedQuickhacks}
              onChange={(e) => setShowLockedQuickhacks(e.target.checked)}
            />
            <span>Mostrar bloqueados</span>
          </label>
        </div>

        {visibleQuickhacks.length === 0 ? (
          <p className="compendium-meta">
            Nenhum Quickhack liberado (requer Netrunner Interface Rank 1+). Marque &ldquo;Mostrar
            bloqueados&rdquo; para consultar a lista completa.
          </p>
        ) : (
          <div className="hud-grid">
            {visibleQuickhacks.map((qh) => {
              const locked = interfaceRank < qh.requiredInterfaceRank;
              return (
                <article key={qh.id} className="hud-card">
                  <div className="hud-card-header">
                    <h3 className="hud-card-title">{qh.name}</h3>
                    <span className="hud-badge">
                      {qh.tier} · DV{qh.dv}
                    </span>
                  </div>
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
            {currentDeck ? `${currentDeck.name} (${overview.slots.availableDeckSlots} livres)` : 'Sem Deck'}
          </span>
        </div>

        <div className="inline-form-row">
          <select
            className="toolbar-select"
            style={{ flex: 1 }}
            aria-label="Selecionar modelo de Cyberdeck"
            value={currentDeck?.itemId ?? ''}
            onChange={(e) => {
              const nextDeck = COMPENDIUM.cyberdecks.find((d) => d.id === e.target.value) ?? null;
              void onSetCyberdeck(nextDeck);
            }}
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
                  disabled={!canAddProgram}
                  onClick={() => selectedProgram && void onAddProgram(selectedProgram)}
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
                  disabled={!canAddHardware}
                  onClick={() => selectedHardware && void onAddHardware(selectedHardware)}
                >
                  <Layers size={14} aria-hidden="true" />
                  Hardware
                </button>
              </div>
            </div>

            {/* Loaded Programs */}
            {loadedPrograms.length > 0 && (
              <div className="skill-editor-grid">
                {loadedPrograms.map((prog) => (
                  <div key={prog.id} className="skill-row-card sheet-skill-card">
                    <div className="skill-row-info">
                      <strong>{prog.name}</strong>
                      <span className="char-role-line">
                        {prog.tier ?? 'Programa'}
                        {prog.rezMax !== null && prog.rezMax > 0
                          ? ` · REZ ${prog.rezCurrent ?? prog.rezMax}/${prog.rezMax}`
                          : ''}
                      </span>
                    </div>

                    <div className="sheet-skill-actions">
                      <button
                        type="button"
                        className={prog.active ? 'ip-upgrade-btn' : 'btn-secondary'}
                        style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                        onClick={() => void onToggleProgramActive(prog.id)}
                      >
                        {prog.active ? 'Ativo' : 'Inativo'}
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
                        onClick={() => void onRemoveNetrunningEntry(prog.id, prog.name)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Loaded Hardware */}
            {loadedHardware.length > 0 && (
              <div className="skill-editor-grid">
                {loadedHardware.map((hw) => (
                  <div key={hw.id} className="skill-row-card">
                    <div className="skill-row-info">
                      <strong>{hw.name}</strong>
                      <span className="char-role-line">Hardware de Cyberdeck</span>
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Remover ${hw.name}`}
                      onClick={() => void onRemoveNetrunningEntry(hw.id, hw.name)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

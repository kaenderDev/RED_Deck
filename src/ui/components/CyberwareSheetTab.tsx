import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  Cpu,
  Dices,
  HeartPulse,
  Plus,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { COMPENDIUM, type CyberwareDefinition } from '@data/index';
import type {
  CharacterCyberwareRecord,
  CharacterHumanityLogRecord,
  CyberwareCategory,
  HumanitySourceType,
} from '@db/types';
import {
  getCyberwareSlotPools,
  getNeuroportDefenseSummary,
  HUMANITY_2077_PRESETS,
  rollHumanityDice,
  validateCyberwareInstallation,
  type HumanityMetrics,
} from '@rules/index';

interface CyberwareSheetTabProps {
  cyberware: CharacterCyberwareRecord[];
  baseBody?: number;
  humanity: HumanityMetrics;
  humanityLog: CharacterHumanityLogRecord[];
  berserkActive: boolean;
  onToggleBerserk: () => void;
  onActivateSandevistan: () => Promise<void>;
  onInstallCyberware: (def: CyberwareDefinition, hlLoss: number) => Promise<void>;
  onRemoveCyberware: (id: string, name: string) => Promise<void>;
  onAdjustHumanity: (params: {
    delta: number;
    reason: string;
    sourceType: HumanitySourceType;
  }) => Promise<void>;
}

const CATEGORY_LABELS: Record<CyberwareCategory, string> = {
  fashionware: 'Fashionware',
  neuralware: 'Neuralware',
  cyberoptics: 'Cyberoptics',
  cyberaudio: 'Cyberaudio',
  internal: 'Interno',
  external: 'Externo',
  cyberlimb: 'Cyberlimbs',
  borgware: 'Borgware',
};

export function CyberwareSheetTab({
  cyberware,
  baseBody,
  humanity,
  humanityLog,
  berserkActive,
  onToggleBerserk,
  onActivateSandevistan,
  onInstallCyberware,
  onRemoveCyberware,
  onAdjustHumanity,
}: CyberwareSheetTabProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CyberwareCategory | 'all'>('all');
  const [useAverageHl, setUseAverageHl] = useState(true);
  const [presetId, setPresetId] = useState(HUMANITY_2077_PRESETS[0].id);
  const [manualDelta, setManualDelta] = useState('-3');
  const [manualReason, setManualReason] = useState('');

  const slotPools = useMemo(() => getCyberwareSlotPools(cyberware), [cyberware]);
  const neuroport = useMemo(() => getNeuroportDefenseSummary(cyberware), [cyberware]);

  const hasExperimentalSandevistan = cyberware.some(
    (c) => c.installed && c.itemId === 'cemk-experimental-sandevistan',
  );
  const hasBerserk = cyberware.some((c) => c.installed && c.itemId === 'cemk-berserk-implant');

  const catalogFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPENDIUM.cyberware.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.requires?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, category]);

  async function handleInstall(def: CyberwareDefinition) {
    const hl = useAverageHl ? def.humanityLossAverage : rollHumanityDice(def.humanityLossDice);
    await onInstallCyberware(def, hl);
  }

  async function handleTherapy(kind: 'standard' | 'extreme') {
    const dice = kind === 'standard' ? '2d6' : '4d6';
    const gain = rollHumanityDice(dice);
    await onAdjustHumanity({
      delta: gain,
      reason:
        kind === 'standard'
          ? `Terapia Padrão (+${gain} HUM · ${dice})`
          : `Terapia Extrema (+${gain} HUM · ${dice})`,
      sourceType: 'therapy',
    });
  }

  async function handleApplyPreset() {
    const preset = HUMANITY_2077_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const rolled = rollHumanityDice(preset.dice);
    const delta = preset.direction === 'loss' ? -rolled : rolled;
    await onAdjustHumanity({
      delta,
      reason: `${preset.label} (${delta > 0 ? `+${delta}` : delta} · ${preset.dice})`,
      sourceType: preset.sourceType,
    });
  }

  async function handleApplyManual() {
    const val = Number(manualDelta);
    if (Number.isNaN(val) || val === 0) return;
    await onAdjustHumanity({
      delta: val,
      reason: manualReason.trim() || 'Ajuste manual de Humanidade',
      sourceType: 'manual',
    });
    setManualReason('');
  }

  return (
    <div className="compendium-stack">
      {/* Cyberpsychosis Alert */}
      {humanity.psychosisState !== 'stable' && (
        <div className="hud-banner is-error" role="alert">
          <div>
            <strong>
              <AlertTriangle size={15} aria-hidden="true" /> Alerta de {humanity.psychosisLabel}:
            </strong>{' '}
            {humanity.psychosisState === 'extreme_cyberpsychosis'
              ? 'Humanidade negativa! O personagem caiu em Ciberpsicose Extrema — ativar Sandevistan Experimental causa dano direto no HP.'
              : humanity.psychosisState === 'cyberpsychosis'
                ? 'EMP efetivo crítico (≤ 1). Sinais severos de dissociação e risco iminente de perda de controle.'
                : 'EMP efetivo em 2. Sintomas dissociativos começando a aparecer — considere Terapia ou descanso com a crew.'}
          </div>
          <span className="hud-badge">EMP {humanity.effectiveEmp}</span>
        </div>
      )}

      {/* Active 2077 Implants Controls */}
      {(hasExperimentalSandevistan || hasBerserk) && (
        <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <h2 className="compendium-section-title">
            <Zap size={16} aria-hidden="true" /> Implantes Ativos (Combate)
          </h2>
          <div className="header-actions">
            {hasExperimentalSandevistan && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => void onActivateSandevistan()}
              >
                <Zap size={15} aria-hidden="true" />
                Ativar Experimental Sandevistan (-2d6 HL)
              </button>
            )}
            {hasBerserk && (
              <button
                type="button"
                className={berserkActive ? 'btn-primary' : 'btn-secondary'}
                onClick={onToggleBerserk}
              >
                <Activity size={15} aria-hidden="true" />
                {berserkActive ? 'Berserk ATIVO (Desativar)' : 'Ativar Berserk Implant (20 rodadas)'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Humanity & Option Slots Overview */}
      <div className="derived-strip" style={{ marginBottom: 0 }}>
        <div>
          <span>Humanidade</span>
          <strong>
            {humanity.currentHumanity}/{humanity.maxHumanity}
          </strong>
        </div>
        <div>
          <span>EMP Efetivo</span>
          <strong>
            {humanity.effectiveEmp} (Base {humanity.baseEmp})
          </strong>
        </div>
        <div>
          <span>Self-ICE</span>
          <strong>
            {neuroport.selfIceCount}/3
            {neuroport.passwallDv ? ` (DV${neuroport.passwallDv})` : ''}
          </strong>
        </div>
        {slotPools.map((pool) => (
          <div key={pool.pool}>
            <span>{pool.label}</span>
            <strong>
              {pool.used}/{pool.provided} slots
            </strong>
          </div>
        ))}
      </div>

      {/* Installed Cyberware */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Cpu size={16} aria-hidden="true" /> Cyberware Instalado ({cyberware.length})
          </h2>
          <span className="hud-badge">Penalidade Max HUM: -{humanity.cyberwareMaxPenalty}</span>
        </div>

        {cyberware.length === 0 ? (
          <p className="compendium-meta">Nenhum implante instalado no personagem.</p>
        ) : (
          <div className="skill-editor-grid">
            {cyberware.map((cw) => (
              <div key={cw.id} className="skill-row-card">
                <div className="skill-row-info">
                  <strong>
                    {cw.name}
                    {cw.isFreeCreation ? ' (Gratuito)' : ''}
                  </strong>
                  <span className="char-role-line">
                    {CATEGORY_LABELS[cw.category]} · HL {cw.humanityLoss}
                    {cw.maxHumanityPenalty > 0 ? ` · Max HUM -${cw.maxHumanityPenalty}` : ''}
                    {cw.optionSlotsProvided > 0 ? ` · +${cw.optionSlotsProvided} slots` : ''}
                    {cw.optionSlotsUsed > 0 ? ` · usa ${cw.optionSlotsUsed} slot(s)` : ''}
                  </span>
                </div>

                <button
                  type="button"
                  className="icon-btn danger"
                  title={`Remover ${cw.name}`}
                  aria-label={`Remover ${cw.name}`}
                  onClick={() => void onRemoveCyberware(cw.id, cw.name)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Humanity Therapy + Loss & Gain 2077 */}
      <div className="hud-grid">
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <HeartPulse size={16} aria-hidden="true" /> Terapia &amp; Perda / Ganho de Humanidade
            </h2>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleTherapy('standard')}
            >
              <Dices size={14} aria-hidden="true" />
              Terapia Padrão (+2d6 · 500 eb)
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleTherapy('extreme')}
            >
              <Dices size={14} aria-hidden="true" />
              Terapia Extrema (+4d6 · 1.000 eb)
            </button>
          </div>

          <div className="inline-form-row">
            <select
              className="toolbar-select"
              style={{ flex: 1 }}
              aria-label="Evento de Perda ou Ganho de Humanidade"
              value={presetId}
              onChange={(e) => setPresetId(e.target.value)}
            >
              {HUMANITY_2077_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.direction === 'loss' ? `-${p.dice}` : `+${p.dice}`}] {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleApplyPreset()}
            >
              Rolar Evento
            </button>
          </div>

          <div className="inline-form-row">
            <input
              type="number"
              className="lifepath-input"
              style={{ maxWidth: '88px' }}
              aria-label="Ajuste manual de Humanidade"
              value={manualDelta}
              onChange={(e) => setManualDelta(e.target.value)}
            />
            <input
              type="text"
              className="lifepath-input"
              placeholder="Motivo do ajuste..."
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleApplyManual()}
            >
              Aplicar
            </button>
          </div>
        </article>

        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Brain size={16} aria-hidden="true" /> Histórico de Humanidade ({humanityLog.length})
            </h2>
          </div>

          {humanityLog.length === 0 ? (
            <p className="compendium-meta">
              Instalações de cyberware, sessões de terapia e eventos de trauma aparecerão aqui.
            </p>
          ) : (
            <ul className="dice-history-list">
              {humanityLog.slice(0, 12).map((entry) => (
                <li key={entry.id} className="dice-history-item">
                  <span>{entry.reason}</span>
                  <strong>{entry.delta > 0 ? `+${entry.delta}` : entry.delta}</strong>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>

      {/* Install New Cyberware Catalog */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">Instalar Novo Cyberware</h2>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={useAverageHl}
              onChange={(e) => setUseAverageHl(e.target.checked)}
            />
            <span>Usar média de HL (desmarque para rolar dados)</span>
          </label>
        </div>

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <label className="search-box">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar cyberware para instalar"
              placeholder="Buscar implante por nome ou efeito..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>

          <select
            className="toolbar-select"
            aria-label="Filtrar categoria de cyberware para instalar"
            value={category}
            onChange={(e) => setCategory(e.target.value as CyberwareCategory | 'all')}
          >
            <option value="all">Todas as categorias</option>
            {(Object.keys(CATEGORY_LABELS) as CyberwareCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="hud-grid">
          {catalogFiltered.map((def) => {
            const check = validateCyberwareInstallation(cyberware, def, { baseBody });
            return (
              <article key={def.id} className="hud-card">
                <div className="hud-card-header">
                  <h3 className="hud-card-title">{def.name}</h3>
                  <span className="hud-badge">{def.cost.toLocaleString('pt-BR')} eb</span>
                </div>
                <p className="compendium-tags">
                  <span>{CATEGORY_LABELS[def.category]}</span>
                  <span>
                    HL {def.humanityLossDice} ({def.humanityLossAverage})
                  </span>
                  <span>Max HUM -{def.maxHumanityPenalty}</span>
                  {def.optionSlotsUsed > 0 && <span>{def.optionSlotsUsed} slot(s)</span>}
                  {def.optionSlotsProvided > 0 && <span>+{def.optionSlotsProvided} slots</span>}
                </p>
                <p className="compendium-meta">{def.description}</p>
                {!check.allowed && <p className="char-role-line">{check.reason}</p>}
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!check.allowed}
                    aria-label={`Instalar ${def.name}`}
                    onClick={() => void handleInstall(def)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Instalar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

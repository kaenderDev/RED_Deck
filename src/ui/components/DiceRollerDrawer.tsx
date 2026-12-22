import { useState } from 'react';
import { Dices, Flame, Skull, Trash2, X, Zap } from 'lucide-react';
import type { DiceHistoryEntry } from '@rules/index';

interface DiceRollerDrawerProps {
  open: boolean;
  onClose: () => void;
  history: DiceHistoryEntry[];
  onClearHistory: () => void;
  currentLuck: number;
  luckToSpend: number;
  onChangeLuckToSpend: (next: number) => void;
  extraModifier: number;
  onChangeExtraModifier: (next: number) => void;
  aimedShot: boolean;
  onToggleAimedShot: () => void;
  onRollInitiative: () => void;
  onRollFacedown: () => void;
  onRollDeathSave: () => void;
  onRollCustomDamage: (diceCount: number, isPowerWeapon: boolean) => void;
  onRollCriticalInjury: (location: 'body' | 'head') => void;
}

export function DiceRollerDrawer({
  open,
  onClose,
  history,
  onClearHistory,
  currentLuck,
  luckToSpend,
  onChangeLuckToSpend,
  extraModifier,
  onChangeExtraModifier,
  aimedShot,
  onToggleAimedShot,
  onRollInitiative,
  onRollFacedown,
  onRollDeathSave,
  onRollCustomDamage,
  onRollCriticalInjury,
}: DiceRollerDrawerProps) {
  const [damageDice, setDamageDice] = useState(3);
  const [powerWeaponMode, setPowerWeaponMode] = useState(false);

  if (!open) {
    return null;
  }

  const latest = history[0] ?? null;

  return (
    <aside className="dice-drawer" aria-label="Rolador de Dados">
      <div className="dice-drawer-header">
        <div className="hud-card-title">
          <Dices size={18} aria-hidden="true" />
          <span>Rolador Interlock</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Fechar rolador"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Latest Roll Highlight */}
      {latest && (
        <div
          className={`roll-spotlight${
            latest.kind === 'check' && latest.outcome === 'critical_success'
              ? ' is-crit'
              : latest.kind === 'check' && latest.outcome === 'critical_failure'
                ? ' is-fumble'
                : (latest.kind === 'damage' || latest.kind === 'autofire') && latest.isCriticalInjury
                  ? ' is-crit-injury'
                  : latest.kind === 'death_save'
                    ? latest.survived
                      ? ' is-crit'
                      : ' is-fumble'
                    : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="roll-spotlight-label">{latest.label}</span>

          {latest.kind === 'check' && (
            <>
              <strong className="roll-spotlight-total">{latest.total}</strong>
              <p className="roll-breakdown">
                d10: <strong>{latest.naturalRoll}</strong>
                {latest.secondRoll !== null &&
                  (latest.outcome === 'critical_success'
                    ? ` (+${latest.secondRoll} Explosão!)`
                    : ` (-${latest.secondRoll} Implosão!)`)}
                {` + STAT ${latest.statValue}`}
                {latest.skillLevel > 0 ? ` + Perícia ${latest.skillLevel}` : ''}
                {latest.modifier !== 0
                  ? ` ${latest.modifier > 0 ? `+ Mod ${latest.modifier}` : `- Mod ${Math.abs(latest.modifier)}`}`
                  : ''}
                {latest.luckSpent > 0 ? ` + LUCK ${latest.luckSpent}` : ''}
                {latest.woundPenalty !== 0 ? ` - Ferido ${Math.abs(latest.woundPenalty)}` : ''}
              </p>
            </>
          )}

          {latest.kind === 'damage' && (
            <>
              <strong className="roll-spotlight-total">
                {latest.rawTotal}
                {latest.isAimedHead ? ' (×2 Cabeça)' : ''}
              </strong>
              <p className="roll-breakdown">
                Dados: [{latest.dice.join(', ')}]
                {latest.flatBonus !== 0 ? ` + ${latest.flatBonus}` : ''}
              </p>
              {latest.isCriticalInjury && (
                <div className="crit-injury-alert">
                  <span>
                    <Flame size={14} aria-hidden="true" /> FERIMENTO CRÍTICO! (+
                    {latest.criticalBonusDamage} dano direto)
                  </span>
                  <div className="header-actions">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onRollCriticalInjury('body')}
                    >
                      Tabela Corpo (2d6)
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onRollCriticalInjury('head')}
                    >
                      Tabela Cabeça (2d6)
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {latest.kind === 'autofire' && (
            <>
              <strong className="roll-spotlight-total">{latest.rawTotal}</strong>
              <p className="roll-breakdown">
                2d6: [{latest.dice.join(', ')}] × {latest.effectiveMultiplier}
              </p>
            </>
          )}

          {latest.kind === 'death_save' && (
            <>
              <strong className="roll-spotlight-total">
                {latest.survived ? 'SOBREVIVEU' : 'FALHOU'}
              </strong>
              <p className="roll-breakdown">
                d10: {latest.naturalRoll}
                {latest.penalty > 0 ? ` + ${latest.penalty}` : ''} = {latest.total} (precisava &lt;{' '}
                {latest.bodyTarget}
                {latest.naturalTenFail ? ' · 10 natural sempre falha!' : ''})
              </p>
            </>
          )}

          {latest.kind === 'critical_injury' && (
            <>
              <strong className="roll-spotlight-total">
                [{latest.rollTotal}] {latest.injury?.name ?? 'Ferimento'}
              </strong>
              <p className="roll-breakdown">
                2d6: [{latest.dice.join(', ')}] — {latest.injury?.effect}
              </p>
              {latest.injury && (
                <p className="compendium-meta">
                  <strong>Quick Fix:</strong> {latest.injury.quickFix} ·{' '}
                  <strong>Tratamento:</strong> {latest.injury.treatment}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Modifiers for next check */}
      <div className="dice-modifiers-bar">
        <div className="dice-mod-item">
          <span>Gastar LUCK ({currentLuck} disp.)</span>
          <div className="mini-step">
            <button
              type="button"
              aria-label="Diminuir LUCK a gastar"
              disabled={luckToSpend <= 0}
              onClick={() => onChangeLuckToSpend(Math.max(0, luckToSpend - 1))}
            >
              −
            </button>
            <span>{luckToSpend}</span>
            <button
              type="button"
              aria-label="Aumentar LUCK a gastar"
              disabled={luckToSpend >= currentLuck}
              onClick={() => onChangeLuckToSpend(Math.min(currentLuck, luckToSpend + 1))}
            >
              +
            </button>
          </div>
        </div>

        <div className="dice-mod-item">
          <span>Modificador Extra</span>
          <div className="mini-step">
            <button
              type="button"
              aria-label="Diminuir modificador extra"
              onClick={() => onChangeExtraModifier(extraModifier - 1)}
            >
              −
            </button>
            <span>{extraModifier >= 0 ? `+${extraModifier}` : extraModifier}</span>
            <button
              type="button"
              aria-label="Aumentar modificador extra"
              onClick={() => onChangeExtraModifier(extraModifier + 1)}
            >
              +
            </button>
          </div>
        </div>

        <label className="inline-check">
          <input type="checkbox" checked={aimedShot} onChange={onToggleAimedShot} />
          <span>Tiro Mirado (-8 / ×2)</span>
        </label>
      </div>

      {/* Quick Actions */}
      <div className="dice-quick-actions">
        <button type="button" className="btn-secondary" onClick={onRollInitiative}>
          <Zap size={14} aria-hidden="true" />
          Iniciativa
        </button>
        <button type="button" className="btn-secondary" onClick={onRollFacedown}>
          Facedown
        </button>
        <button type="button" className="btn-secondary" onClick={onRollDeathSave}>
          <Skull size={14} aria-hidden="true" />
          Death Save
        </button>
      </div>

      {/* Custom Damage Roller */}
      <div className="dice-damage-box">
        <div className="hud-card-header">
          <span className="char-role-line">Rolar Dano ({damageDice}d6)</span>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={powerWeaponMode}
              onChange={(e) => setPowerWeaponMode(e.target.checked)}
            />
            <span>Power (+5 crit)</span>
          </label>
        </div>

        <div className="inline-form-row">
          <select
            className="toolbar-select"
            aria-label="Quantidade de dados d6"
            value={damageDice}
            onChange={(e) => setDamageDice(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n}d6
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onRollCustomDamage(damageDice, powerWeaponMode)}
          >
            <Flame size={14} aria-hidden="true" />
            Rolar Dano
          </button>
        </div>

        <div className="inline-form-row">
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={() => onRollCriticalInjury('body')}
          >
            Crítico Corpo (2d6)
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={() => onRollCriticalInjury('head')}
          >
            Crítico Cabeça (2d6)
          </button>
        </div>
      </div>

      {/* Session Roll History */}
      <div className="dice-history">
        <div className="hud-card-header">
          <span className="char-role-line">Histórico da Sessão ({history.length})</span>
          {history.length > 0 && (
            <button
              type="button"
              className="icon-btn"
              title="Limpar histórico"
              aria-label="Limpar histórico de rolagens"
              onClick={onClearHistory}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="compendium-meta">
            Clique em qualquer STAT, Perícia ou Arma na ficha para rolar automaticamente.
          </p>
        ) : (
          <ul className="dice-history-list">
            {history.map((entry) => (
              <li key={entry.id} className="dice-history-item">
                <span>{entry.label}</span>
                <strong>
                  {entry.kind === 'check' && entry.total}
                  {entry.kind === 'damage' &&
                    `${entry.rawTotal}${entry.isCriticalInjury ? ' (CRIT!)' : ''}`}
                  {entry.kind === 'autofire' && `${entry.rawTotal}`}
                  {entry.kind === 'death_save' && (entry.survived ? 'OK' : 'FALHA')}
                  {entry.kind === 'critical_injury' && `[${entry.rollTotal}] ${entry.injury?.name ?? ''}`}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

import { useState } from 'react';
import { Car, Cpu, Plus, Shield, Stethoscope, Trash2, Users, Wrench } from 'lucide-react';
import { getQuickhacksForInterfaceRank, getRoleByName } from '@data/index';
import type { CharacterRoleRecord } from '@db/types';
import {
  calculateMedtechMedicine,
  calculateSoloCombatAwareness,
  calculateTechMaker,
  getNetrunnerMetrics,
  getRoleTierReference,
  MEDTECH_PHARMACEUTICALS,
  parseMedtechAllocation,
  parseSoloAllocation,
  parseTechAllocation,
  type MedtechMedicineAllocation,
  type SoloCombatAwarenessAllocation,
  type TechMakerAllocation,
} from '@rules/index';

interface RoleAbilitiesPanelProps {
  roles: CharacterRoleRecord[];
  onUpdateRoleDetails: (roleId: string, details: Record<string, unknown>) => Promise<void>;
}

interface GarageEntry {
  id: string;
  name: string;
  upgrades: string;
}

interface TeamMemberEntry {
  id: string;
  name: string;
  specialty: string;
  loyalty: number;
}

function parseList<T>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw as T[]) : [];
}

export function RoleAbilitiesPanel({ roles, onUpdateRoleDetails }: RoleAbilitiesPanelProps) {
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleUpgrades, setVehicleUpgrades] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('Guarda-Costas');

  return (
    <div className="compendium-stack">
      {roles.map((role) => {
        const def = getRoleByName(role.roleName);

        // SOLO — Combat Awareness
        if (role.roleName === 'Solo') {
          const alloc = parseSoloAllocation(role.details);
          const summary = calculateSoloCombatAwareness(role.rank, alloc);

          const updateSolo = (next: SoloCombatAwarenessAllocation) =>
            onUpdateRoleDetails(role.id, { ...role.details, combatAwareness: next });

          return (
            <article key={role.id} className="hud-panel form-panel">
              <div className="hud-card-header">
                <h2 className="compendium-section-title">
                  <Shield size={16} aria-hidden="true" /> Solo — Combat Awareness (Rank {role.rank})
                </h2>
                <span className="hud-badge">
                  Restantes: {summary.pointsRemaining}/{role.rank} pts
                </span>
              </div>
              <p className="compendium-meta">
                Aloque pontos antes da iniciativa ou gastando uma Ação em combate. Threat Detection
                soma automaticamente na perícia Perception.
              </p>

              <div className="skill-editor-grid">
                {(
                  [
                    ['damageDeflection', 'Damage Deflection (2 pts / -1 dano)', 2],
                    ['initiativeReaction', 'Initiative Reaction (1 pt / +1 Iniciativa)', 1],
                    ['precisionAttack', 'Precision Attack (3 pts / +1 Ataque)', 3],
                    ['spotWeakness', 'Spot Weakness (1 pt / +1 Dano 1º ataque)', 1],
                    ['threatDetection', 'Threat Detection (1 pt / +1 Perception)', 1],
                  ] as const
                ).map(([field, label, cost]) => {
                  const val = alloc[field];
                  return (
                    <div key={field} className="skill-row-card">
                      <div className="skill-row-info">
                        <strong>{label}</strong>
                        <span className="char-role-line">Gasto: {val * cost} pt(s)</span>
                      </div>
                      <div className="stepper-control compact">
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Diminuir ${field}`}
                          disabled={val <= 0}
                          onClick={() => updateSolo({ ...alloc, [field]: val - 1 })}
                        >
                          −
                        </button>
                        <strong className="stepper-value">{val}</strong>
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Aumentar ${field}`}
                          disabled={summary.pointsRemaining < cost}
                          onClick={() => updateSolo({ ...alloc, [field]: val + 1 })}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="skill-row-card">
                  <div className="skill-row-info">
                    <strong>Fumble Recovery (4 pts)</strong>
                    <span className="char-role-line">Ignora falhas críticas (rolar 1 no d10)</span>
                  </div>
                  <button
                    type="button"
                    className={alloc.fumbleRecovery ? 'btn-primary' : 'btn-secondary'}
                    disabled={!alloc.fumbleRecovery && summary.pointsRemaining < 4}
                    onClick={() =>
                      updateSolo({ ...alloc, fumbleRecovery: !alloc.fumbleRecovery })
                    }
                  >
                    {alloc.fumbleRecovery ? 'Ativo' : 'Ativar'}
                  </button>
                </div>
              </div>
            </article>
          );
        }

        // NETRUNNER — Interface & Quickhacking 2077
        if (role.roleName === 'Netrunner') {
          const net = getNetrunnerMetrics(role.rank);
          const unlocked = getQuickhacksForInterfaceRank(role.rank);

          return (
            <article key={role.id} className="hud-panel form-panel">
              <div className="hud-card-header">
                <h2 className="compendium-section-title">
                  <Cpu size={16} aria-hidden="true" /> Netrunner — Interface (Rank {role.rank})
                </h2>
                <span className="hud-badge">{net.netActionsPerTurn} NET Actions / turno</span>
              </div>

              <div className="derived-strip" style={{ marginBottom: 0 }}>
                <div>
                  <span>NET Actions</span>
                  <strong>{net.netActionsPerTurn}</strong>
                </div>
                <div>
                  <span>Quickhacks Liberados</span>
                  <strong>{unlocked.length}/11</strong>
                </div>
                <div>
                  <span>Firewall Neuroport</span>
                  <strong>{net.autoBypassBaseNeuroportFirewall ? 'Auto-Bypass' : 'Teste DV6'}</strong>
                </div>
                <div>
                  <span>Scanner</span>
                  <strong>NET Action</strong>
                </div>
              </div>

              <p className="compendium-tags">
                {net.unlockedQuickhackTiers.map((tier) => (
                  <span key={tier} className="tag-highlight">
                    Tier {tier} Liberado
                  </span>
                ))}
              </p>
            </article>
          );
        }

        // TECH — Maker
        if (role.roleName === 'Tech') {
          const alloc = parseTechAllocation(role.details);
          const summary = calculateTechMaker(role.rank, alloc);

          const updateTech = (next: TechMakerAllocation) =>
            onUpdateRoleDetails(role.id, { ...role.details, maker: next });

          return (
            <article key={role.id} className="hud-panel form-panel">
              <div className="hud-card-header">
                <h2 className="compendium-section-title">
                  <Wrench size={16} aria-hidden="true" /> Tech — Maker (Rank {role.rank})
                </h2>
                <span className="hud-badge">
                  Restantes: {summary.pointsRemaining}/{summary.totalBudget} pts
                </span>
              </div>
              <p className="compendium-meta">
                Cada Rank concede 2 pontos entre as 4 especialidades. Field Expertise soma
                automaticamente nas perícias técnicas da ficha.
              </p>

              <div className="skill-editor-grid">
                {(
                  [
                    ['fieldExpertise', 'Field Expertise (reparos e testes técnicos)'],
                    ['upgradeExpertise', 'Upgrade Expertise (melhorar itens)'],
                    ['fabricationExpertise', 'Fabrication Expertise (fabricar itens)'],
                    ['inventionExpertise', 'Invention Expertise (criar projetos novos)'],
                  ] as const
                ).map(([field, label]) => {
                  const val = alloc[field];
                  return (
                    <div key={field} className="skill-row-card">
                      <div className="skill-row-info">
                        <strong>{label}</strong>
                      </div>
                      <div className="stepper-control compact">
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Diminuir ${field}`}
                          disabled={val <= 0}
                          onClick={() => updateTech({ ...alloc, [field]: val - 1 })}
                        >
                          −
                        </button>
                        <strong className="stepper-value">{val}</strong>
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Aumentar ${field}`}
                          disabled={summary.pointsRemaining <= 0}
                          onClick={() => updateTech({ ...alloc, [field]: val + 1 })}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        }

        // MEDTECH — Medicine
        if (role.roleName === 'Medtech') {
          const alloc = parseMedtechAllocation(role.details);
          const summary = calculateMedtechMedicine(role.rank, alloc);

          const updateMedtech = (next: MedtechMedicineAllocation) =>
            onUpdateRoleDetails(role.id, { ...role.details, medicine: next });

          const toggleFormula = (formula: string) => {
            const exists = alloc.unlockedFormulas.includes(formula);
            const nextFormulas = exists
              ? alloc.unlockedFormulas.filter((f) => f !== formula)
              : [...alloc.unlockedFormulas, formula];
            void updateMedtech({ ...alloc, unlockedFormulas: nextFormulas });
          };

          return (
            <article key={role.id} className="hud-panel form-panel">
              <div className="hud-card-header">
                <h2 className="compendium-section-title">
                  <Stethoscope size={16} aria-hidden="true" /> Medtech — Medicine (Rank {role.rank})
                </h2>
                <span className="hud-badge">
                  Restantes: {summary.pointsRemaining}/{summary.totalBudget} pts
                </span>
              </div>

              <div className="derived-strip" style={{ marginBottom: 0 }}>
                <div>
                  <span>Surgery (Perícia)</span>
                  <strong>+{summary.surgerySkillLevel}</strong>
                </div>
                <div>
                  <span>Medical Tech</span>
                  <strong>+{summary.medicalTechSkillLevel}</strong>
                </div>
                <div>
                  <span>Fórmulas</span>
                  <strong>
                    {alloc.unlockedFormulas.length}/{alloc.pharmaceuticals}
                  </strong>
                </div>
              </div>

              <div className="skill-editor-grid">
                {(
                  [
                    ['surgery', 'Surgery (+2 na perícia Surgery por ponto)'],
                    ['pharmaceuticals', 'Pharmaceuticals (+1 Medical Tech e +1 fórmula)'],
                    ['cryosystem', 'Cryosystem Operation (+1 Medical Tech e criotanks)'],
                  ] as const
                ).map(([field, label]) => {
                  const val = alloc[field];
                  return (
                    <div key={field} className="skill-row-card">
                      <div className="skill-row-info">
                        <strong>{label}</strong>
                      </div>
                      <div className="stepper-control compact">
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Diminuir ${field}`}
                          disabled={val <= 0}
                          onClick={() => updateMedtech({ ...alloc, [field]: val - 1 })}
                        >
                          −
                        </button>
                        <strong className="stepper-value">{val}</strong>
                        <button
                          type="button"
                          className="stepper-btn"
                          aria-label={`Aumentar ${field}`}
                          disabled={summary.pointsRemaining <= 0}
                          onClick={() => updateMedtech({ ...alloc, [field]: val + 1 })}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="compendium-tags">
                {MEDTECH_PHARMACEUTICALS.map((formula) => {
                  const active = alloc.unlockedFormulas.includes(formula);
                  return (
                    <button
                      key={formula}
                      type="button"
                      className={`folder-chip${active ? ' active' : ''}`}
                      onClick={() => toggleFormula(formula)}
                    >
                      {formula}
                    </button>
                  );
                })}
              </div>
            </article>
          );
        }

        // OTHER ROLES (Fixer, Nomad, Exec, Lawman, Media, Rockerboy)
        const ref = getRoleTierReference(role.roleName, role.rank);
        const garage = parseList<GarageEntry>(role.details.garage);
        const team = parseList<TeamMemberEntry>(role.details.team);

        return (
          <article key={role.id} className="hud-panel form-panel">
            <div className="hud-card-header">
              <h2 className="compendium-section-title">
                {role.roleName === 'Nomad' && <Car size={16} aria-hidden="true" />}
                {role.roleName === 'Exec' && <Users size={16} aria-hidden="true" />}
                {role.roleName} — {ref.title} (Rank {role.rank})
              </h2>
              <span className="hud-badge">{def?.abilityName ?? role.roleName}</span>
            </div>

            {def && <p className="compendium-meta">{def.abilitySummary}</p>}

            <div className="hud-grid">
              {ref.items.map((item) => (
                <div key={item.label} className="hud-card">
                  <span className="char-role-line">{item.label}</span>
                  <strong style={{ fontSize: '0.95rem' }}>{item.value}</strong>
                </div>
              ))}
            </div>

            {role.roleName === 'Nomad' && (
              <div className="form-panel">
                <h3 className="compendium-section-title">Garagem do Clã ({garage.length})</h3>
                <div className="form-grid">
                  <input
                    type="text"
                    className="lifepath-input"
                    placeholder="Veículo (Ex: Moto esportiva, Carro Compacto...)"
                    value={vehicleName}
                    onChange={(e) => setVehicleName(e.target.value)}
                  />
                  <input
                    type="text"
                    className="lifepath-input"
                    placeholder="Upgrades (Ex: Blindagem, Nitro, Armas...)"
                    value={vehicleUpgrades}
                    onChange={(e) => setVehicleUpgrades(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!vehicleName.trim()}
                    onClick={() => {
                      const next: GarageEntry[] = [
                        ...garage,
                        {
                          id: `veh-${Date.now().toString(36)}`,
                          name: vehicleName.trim(),
                          upgrades: vehicleUpgrades.trim(),
                        },
                      ];
                      setVehicleName('');
                      setVehicleUpgrades('');
                      void onUpdateRoleDetails(role.id, { ...role.details, garage: next });
                    }}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Adicionar Veículo
                  </button>
                </div>

                {garage.length > 0 && (
                  <div className="skill-editor-grid">
                    {garage.map((veh) => (
                      <div key={veh.id} className="skill-row-card">
                        <div className="skill-row-info">
                          <strong>{veh.name}</strong>
                          <span className="char-role-line">
                            {veh.upgrades || 'Sem upgrades listados'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Remover ${veh.name}`}
                          onClick={() =>
                            void onUpdateRoleDetails(role.id, {
                              ...role.details,
                              garage: garage.filter((g) => g.id !== veh.id),
                            })
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {role.roleName === 'Exec' && (
              <div className="form-panel">
                <h3 className="compendium-section-title">Equipe Corporativa ({team.length})</h3>
                <div className="form-grid">
                  <input
                    type="text"
                    className="lifepath-input"
                    placeholder="Nome do subordinado..."
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                  />
                  <select
                    className="lifepath-select"
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                  >
                    <option value="Guarda-Costas">Guarda-Costas</option>
                    <option value="Motorista">Motorista</option>
                    <option value="Netrunner">Netrunner</option>
                    <option value="Técnico">Técnico</option>
                    <option value="Agente Secreto">Agente Secreto</option>
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!memberName.trim()}
                    onClick={() => {
                      const next: TeamMemberEntry[] = [
                        ...team,
                        {
                          id: `tm-${Date.now().toString(36)}`,
                          name: memberName.trim(),
                          specialty: memberRole,
                          loyalty: 4,
                        },
                      ];
                      setMemberName('');
                      void onUpdateRoleDetails(role.id, { ...role.details, team: next });
                    }}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Adicionar Membro
                  </button>
                </div>

                {team.length > 0 && (
                  <div className="skill-editor-grid">
                    {team.map((m) => (
                      <div key={m.id} className="skill-row-card">
                        <div className="skill-row-info">
                          <strong>{m.name}</strong>
                          <span className="char-role-line">
                            {m.specialty} · Lealdade {m.loyalty}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Remover ${m.name}`}
                          onClick={() =>
                            void onUpdateRoleDetails(role.id, {
                              ...role.details,
                              team: team.filter((t) => t.id !== m.id),
                            })
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

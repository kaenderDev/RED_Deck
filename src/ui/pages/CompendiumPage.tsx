import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  AUTOFIRE_RANGE_DVS,
  COMPENDIUM,
  COMPENDIUM_TABS,
  RANGE_BANDS,
  SINGLE_SHOT_RANGE_DVS,
  type CompendiumTabId,
  type QuickhackTier,
  type SkillCategory,
  type WeaponRangeClass,
} from '@data/index';
import type { CyberwareCategory, InjuryLocation } from '@db/types';

const RANGE_CLASS_LABELS: Record<WeaponRangeClass, string> = {
  pistol: 'Pistola',
  smg: 'SMG',
  shotgun_slug: 'Escopeta (Slug)',
  assault_rifle: 'Fuzil de Assalto',
  sniper_rifle: 'Rifle de Precisão',
  bow_crossbow: 'Arco / Besta',
  grenade_launcher: 'Lançador de Granadas',
  rocket_launcher: 'Lança-Foguetes',
};

const CYBERWARE_CATEGORY_LABELS: Record<CyberwareCategory, string> = {
  fashionware: 'Fashionware (Estético)',
  neuralware: 'Neuralware (Neural)',
  cyberoptics: 'Cyberoptics (Óptica)',
  cyberaudio: 'Cyberaudio (Áudio)',
  internal: 'Interno',
  external: 'Externo',
  cyberlimb: 'Cyberlimbs (Membros)',
  borgware: 'Borgware (Pesado)',
};

const REBUILD_LABELS: Record<'power' | 'smart' | 'tech', string> = {
  power: 'Power',
  smart: 'Smart',
  tech: 'Tech',
};

function formatEb(cost: number): string {
  return `${cost.toLocaleString('pt-BR')} eb`;
}

export function CompendiumPage() {
  const [activeTab, setActiveTab] = useState<CompendiumTabId>('roles');
  const [query, setQuery] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory | 'all'>('all');
  const [cyberwareCategory, setCyberwareCategory] = useState<CyberwareCategory | 'all'>('all');
  const [quickhackTier, setQuickhackTier] = useState<QuickhackTier | 'all'>('all');
  const [injuryLocation, setInjuryLocation] = useState<InjuryLocation | 'all'>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const matches = (parts: Array<string | undefined | null>) => {
    if (!normalizedQuery) return true;
    return parts.some((p) => p && p.toLowerCase().includes(normalizedQuery));
  };

  const filteredRoles = useMemo(
    () =>
      COMPENDIUM.roles.filter((r) =>
        matches([r.name, r.abilityName, r.summary, r.abilitySummary, r.edgerunners2077Notes]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredSkills = useMemo(
    () =>
      COMPENDIUM.skills.filter(
        (s) =>
          (skillCategory === 'all' || s.category === skillCategory) &&
          matches([s.name, s.category, s.stat, s.description]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery, skillCategory],
  );

  const filteredWeapons = useMemo(
    () =>
      COMPENDIUM.weapons.filter((w) =>
        matches([w.name, w.weaponType, w.category, w.damage, w.rebuildClass, w.notes]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredRebuilds = useMemo(
    () =>
      COMPENDIUM.weaponRebuilds.filter((r) =>
        matches([r.name, r.rebuildType, r.eligibleWeapons, r.effect]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredAttachments = useMemo(
    () =>
      COMPENDIUM.weaponAttachments.filter((a) =>
        matches([a.name, a.eligibleWeapons, a.effect]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredArmors = useMemo(
    () => COMPENDIUM.armors.filter((a) => matches([a.name, a.description, a.priceCategory])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredCyberware = useMemo(
    () =>
      COMPENDIUM.cyberware.filter(
        (c) =>
          (cyberwareCategory === 'all' || c.category === cyberwareCategory) &&
          matches([c.name, c.category, c.description, c.requires]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery, cyberwareCategory],
  );

  const filteredQuickhacks = useMemo(
    () =>
      COMPENDIUM.quickhacks.filter(
        (q) =>
          (quickhackTier === 'all' || q.tier === quickhackTier) &&
          matches([q.name, q.tier, q.effect, `DV${q.dv}`]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery, quickhackTier],
  );

  const filteredDecks = useMemo(
    () => COMPENDIUM.cyberdecks.filter((d) => matches([d.name, d.quality, d.description])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredPrograms = useMemo(
    () => COMPENDIUM.programs.filter((p) => matches([p.name, p.programClass, p.effect])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredHardware = useMemo(
    () => COMPENDIUM.cyberdeckHardware.filter((h) => matches([h.name, h.effect])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredGear = useMemo(
    () => COMPENDIUM.gear.filter((g) => matches([g.name, g.category, g.description])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredDrugs = useMemo(
    () =>
      COMPENDIUM.streetDrugs.filter((d) =>
        matches([d.name, d.primaryEffect, d.secondaryEffect]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery],
  );

  const filteredInjuries = useMemo(
    () =>
      COMPENDIUM.criticalInjuries.filter(
        (inj) =>
          (injuryLocation === 'all' || inj.location === injuryLocation) &&
          matches([inj.name, inj.effect, inj.quickFix, inj.treatment, String(inj.roll)]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [normalizedQuery, injuryLocation],
  );

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Compêndio RED</h1>
          <p className="page-subtitle">
            Consulte rapidamente Funções (Roles), perícias, armas Power/Smart/Tech, tabelas de
            alcance, armaduras, cyberware, Quickhacks, Rede (Netrunning), equipamentos e ferimentos
            críticos.
          </p>
        </div>
      </div>

      <div className="compendium-tabs" role="tablist" aria-label="Categorias do compêndio">
        {COMPENDIUM_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`compendium-tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <label className="search-box">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar no compêndio"
            placeholder="Filtrar por nome, efeito ou atributo..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>

        {activeTab === 'skills' && (
          <select
            className="toolbar-select"
            aria-label="Filtrar categoria de perícia"
            value={skillCategory}
            onChange={(e) => setSkillCategory(e.target.value as SkillCategory | 'all')}
          >
            <option value="all">Todas as categorias</option>
            <option value="Awareness">Consciência (Awareness)</option>
            <option value="Body">Corpo (Body)</option>
            <option value="Control">Controle (Control)</option>
            <option value="Education">Educação (Education)</option>
            <option value="Fighting">Combate Corpo a Corpo (Fighting)</option>
            <option value="Performance">Performance</option>
            <option value="Ranged Weapon">Armas à Distância (Ranged)</option>
            <option value="Social">Social</option>
            <option value="Technique">Técnica (Technique)</option>
          </select>
        )}

        {activeTab === 'cyberware' && (
          <select
            className="toolbar-select"
            aria-label="Filtrar categoria de cyberware"
            value={cyberwareCategory}
            onChange={(e) => setCyberwareCategory(e.target.value as CyberwareCategory | 'all')}
          >
            <option value="all">Todas as categorias</option>
            {(Object.keys(CYBERWARE_CATEGORY_LABELS) as CyberwareCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CYBERWARE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        )}

        {activeTab === 'quickhacks' && (
          <select
            className="toolbar-select"
            aria-label="Filtrar tier de Quickhack"
            value={quickhackTier}
            onChange={(e) => setQuickhackTier(e.target.value as QuickhackTier | 'all')}
          >
            <option value="all">Todos os tiers</option>
            <option value="Simple">Simple (DV6 · Rank 1+)</option>
            <option value="Standard">Standard (DV8 · Rank 2+)</option>
            <option value="Difficult">Difficult (DV10 · Rank 3+)</option>
            <option value="Advanced">Advanced (DV12 · Rank 4+)</option>
          </select>
        )}

        {activeTab === 'injuries' && (
          <select
            className="toolbar-select"
            aria-label="Filtrar localização do ferimento"
            value={injuryLocation}
            onChange={(e) => setInjuryLocation(e.target.value as InjuryLocation | 'all')}
          >
            <option value="all">Corpo e Cabeça</option>
            <option value="body">Corpo (2d6)</option>
            <option value="head">Cabeça (2d6)</option>
          </select>
        )}
      </div>

      {activeTab === 'roles' && (
        <div className="hud-grid">
          {filteredRoles.map((role) => (
            <article key={role.id} className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">{role.name}</h3>
                <span className="hud-badge">{role.abilityName}</span>
              </div>
              <p className="hud-card-body">{role.summary}</p>
              <p className="compendium-meta">{role.abilitySummary}</p>
              {role.edgerunners2077Notes && (
                <p className="compendium-meta">
                  <strong>2077:</strong> {role.edgerunners2077Notes}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {activeTab === 'skills' && (
        <div className="hud-grid">
          {filteredSkills.map((skill) => (
            <article key={skill.id} className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">
                  {skill.name}
                  {skill.isDoubleCost ? ' (x2)' : ''}
                </h3>
                <span className="hud-badge">{skill.stat}</span>
              </div>
              <p className="compendium-tags">
                <span>{skill.category}</span>
                {skill.isBasicSkill && <span className="tag-highlight">Básica</span>}
                {skill.isDoubleCost && <span className="tag-highlight">Custo x2</span>}
              </p>
              <p className="hud-card-body">{skill.description}</p>
            </article>
          ))}
        </div>
      )}

      {activeTab === 'weapons' && (
        <div className="compendium-stack">
          <div className="hud-panel">
            <h2 className="compendium-section-title">Tabela de DV por Distância (Tiro Único)</h2>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    {RANGE_BANDS.map((band) => (
                      <th key={band.label}>{band.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(SINGLE_SHOT_RANGE_DVS) as WeaponRangeClass[]).map((rangeClass) => (
                    <tr key={rangeClass}>
                      <td>{RANGE_CLASS_LABELS[rangeClass]}</td>
                      {SINGLE_SHOT_RANGE_DVS[rangeClass].map((dv, idx) => (
                        <td key={RANGE_BANDS[idx].label}>{dv ?? '—'}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td>SMG (Autofire x3)</td>
                    {AUTOFIRE_RANGE_DVS.smg.map((dv, idx) => (
                      <td key={`af-smg-${RANGE_BANDS[idx].label}`}>{dv ?? '—'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Fuzil (Autofire x4)</td>
                    {AUTOFIRE_RANGE_DVS.assault_rifle.map((dv, idx) => (
                      <td key={`af-ar-${RANGE_BANDS[idx].label}`}>{dv ?? '—'}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {filteredRebuilds.length > 0 && (
            <>
              <h2 className="compendium-section-title">
                Rebuilds de Armas 2077 ({filteredRebuilds.length})
              </h2>
              <div className="hud-grid">
                {filteredRebuilds.map((rebuild) => (
                  <article key={rebuild.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{rebuild.name}</h3>
                      <span className="hud-badge">{formatEb(rebuild.cost)}</span>
                    </div>
                    <p className="compendium-tags">
                      <span className="tag-highlight">{REBUILD_LABELS[rebuild.rebuildType]}</span>
                      <span>{rebuild.slotsRequired} slots</span>
                    </p>
                    <p className="compendium-meta">{rebuild.eligibleWeapons}</p>
                    <p className="hud-card-body">{rebuild.effect}</p>
                  </article>
                ))}
              </div>
            </>
          )}

          <h2 className="compendium-section-title">Armas ({filteredWeapons.length})</h2>
          <div className="hud-grid">
            {filteredWeapons.map((weapon) => (
              <article key={weapon.id} className="hud-card">
                <div className="hud-card-header">
                  <h3 className="hud-card-title">{weapon.name}</h3>
                  <span className="hud-badge">{weapon.damage}</span>
                </div>
                <p className="compendium-tags">
                  {weapon.rebuildClass && (
                    <span className="tag-highlight">{REBUILD_LABELS[weapon.rebuildClass]}</span>
                  )}
                  <span>ROF {weapon.rof}</span>
                  <span>{weapon.hands} mão(s)</span>
                  {weapon.magazine !== null && <span>Pente {weapon.magazine}</span>}
                  <span>{weapon.concealable ? 'Ocultável' : 'Não ocultável'}</span>
                  <span>{formatEb(weapon.cost)}</span>
                </p>
                {weapon.notes && <p className="hud-card-body">{weapon.notes}</p>}
              </article>
            ))}
          </div>

          {filteredAttachments.length > 0 && (
            <>
              <h2 className="compendium-section-title">
                Acessórios de Arma ({filteredAttachments.length})
              </h2>
              <div className="hud-grid">
                {filteredAttachments.map((att) => (
                  <article key={att.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{att.name}</h3>
                      <span className="hud-badge">{formatEb(att.cost)}</span>
                    </div>
                    <p className="compendium-tags">
                      <span>{att.slotsRequired} slot(s)</span>
                      <span>{att.eligibleWeapons}</span>
                    </p>
                    <p className="hud-card-body">{att.effect}</p>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'armor' && (
        <div className="hud-grid">
          {filteredArmors.map((armor) => (
            <article key={armor.id} className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">{armor.name}</h3>
                <span className="hud-badge">
                  {armor.isShield ? `${armor.shieldHp} HP` : `SP ${armor.sp}`}
                </span>
              </div>
              <p className="compendium-tags">
                <span>Penalidade: {armor.armorPenalty === 0 ? 'Nenhuma' : armor.armorPenalty}</span>
                <span>{formatEb(armor.cost)}</span>
              </p>
              <p className="hud-card-body">{armor.description}</p>
            </article>
          ))}
        </div>
      )}

      {activeTab === 'cyberware' && (
        <div className="hud-grid">
          {filteredCyberware.map((cw) => (
            <article key={cw.id} className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">{cw.name}</h3>
                <span className="hud-badge">{formatEb(cw.cost)}</span>
              </div>
              <p className="compendium-tags">
                <span>{CYBERWARE_CATEGORY_LABELS[cw.category]}</span>
                <span>
                  HL {cw.humanityLossDice} ({cw.humanityLossAverage})
                </span>
                <span>Instalação: {cw.install}</span>
                {cw.optionSlotsProvided > 0 && <span>+{cw.optionSlotsProvided} slots</span>}
                {cw.optionSlotsUsed > 0 && <span>Usa {cw.optionSlotsUsed} slot(s)</span>}
              </p>
              {cw.requires && <p className="compendium-meta">Requer: {cw.requires}</p>}
              <p className="hud-card-body">{cw.description}</p>
            </article>
          ))}
        </div>
      )}

      {activeTab === 'quickhacks' && (
        <div className="compendium-stack">
          <div className="hud-banner">
            <div>
              <strong>Quickhacking em Neuroports:</strong> Conecte-se a alvos com Neuroport (até 50m
              com Neuroport Cyberdeck Port) usando <code>Interface + 1d10 vs WILL + 1d10</code>,
              faça Breach nos Passwalls e execute 1 Quickhack por alvo por turno.
            </div>
            <span className="hud-badge">Interface 1–4</span>
          </div>

          <div className="hud-grid">
            {filteredQuickhacks.map((qh) => (
              <article key={qh.id} className="hud-card">
                <div className="hud-card-header">
                  <h3 className="hud-card-title">{qh.name}</h3>
                  <span className="hud-badge">DV{qh.dv}</span>
                </div>
                <p className="compendium-tags">
                  <span className="tag-highlight">{qh.tier}</span>
                  <span>Interface Rank {qh.requiredInterfaceRank}+</span>
                </p>
                <p className="hud-card-body">{qh.effect}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'netrunning' && (
        <div className="compendium-stack">
          {filteredDecks.length > 0 && (
            <>
              <h2 className="compendium-section-title">Cyberdecks ({filteredDecks.length})</h2>
              <div className="hud-grid">
                {filteredDecks.map((deck) => (
                  <article key={deck.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{deck.name}</h3>
                      <span className="hud-badge">{deck.totalSlots} Slots</span>
                    </div>
                    <p className="compendium-tags">
                      <span>{formatEb(deck.cost)}</span>
                    </p>
                    <p className="hud-card-body">{deck.description}</p>
                  </article>
                ))}
              </div>
            </>
          )}

          {filteredPrograms.length > 0 && (
            <>
              <h2 className="compendium-section-title">
                Programas &amp; Black ICE ({filteredPrograms.length})
              </h2>
              <div className="hud-grid">
                {filteredPrograms.map((prog) => (
                  <article key={prog.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{prog.name}</h3>
                      <span className="hud-badge">{prog.programClass}</span>
                    </div>
                    <p className="compendium-tags">
                      {prog.per !== undefined && <span>PER {prog.per}</span>}
                      {prog.spd !== undefined && <span>SPD {prog.spd}</span>}
                      {prog.atk !== undefined && <span>ATK {prog.atk}</span>}
                      {prog.def !== undefined && <span>DEF {prog.def}</span>}
                      {prog.rez !== undefined && prog.rez > 0 && <span>REZ {prog.rez}</span>}
                      <span>{formatEb(prog.cost)}</span>
                    </p>
                    <p className="hud-card-body">{prog.effect}</p>
                  </article>
                ))}
              </div>
            </>
          )}

          {filteredHardware.length > 0 && (
            <>
              <h2 className="compendium-section-title">
                Hardware de Cyberdeck ({filteredHardware.length})
              </h2>
              <div className="hud-grid">
                {filteredHardware.map((hw) => (
                  <article key={hw.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{hw.name}</h3>
                      <span className="hud-badge">{hw.slotsRequired} Slot(s)</span>
                    </div>
                    <p className="compendium-tags">
                      <span>{formatEb(hw.cost)}</span>
                    </p>
                    <p className="hud-card-body">{hw.effect}</p>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'gear' && (
        <div className="compendium-stack">
          {filteredGear.length > 0 && (
            <>
              <h2 className="compendium-section-title">Equipamentos ({filteredGear.length})</h2>
              <div className="hud-grid">
                {filteredGear.map((item) => (
                  <article key={item.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{item.name}</h3>
                      <span className="hud-badge">{formatEb(item.cost)}</span>
                    </div>
                    <p className="hud-card-body">{item.description}</p>
                  </article>
                ))}
              </div>
            </>
          )}

          {filteredDrugs.length > 0 && (
            <>
              <h2 className="compendium-section-title">Drogas de Rua ({filteredDrugs.length})</h2>
              <div className="hud-grid">
                {filteredDrugs.map((drug) => (
                  <article key={drug.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">{drug.name}</h3>
                      <span className="hud-badge">{formatEb(drug.cost)}</span>
                    </div>
                    <p className="hud-card-body">
                      <strong>Efeito:</strong> {drug.primaryEffect}
                    </p>
                    <p className="compendium-meta">
                      <strong>Secundário:</strong> {drug.secondaryEffect}
                    </p>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'injuries' && (
        <div className="hud-grid">
          {filteredInjuries.map((injury) => (
            <article key={injury.id} className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">
                  [{injury.roll}] {injury.name}
                </h3>
                <span className="hud-badge">
                  {injury.location === 'head' ? 'Cabeça' : 'Corpo'}
                </span>
              </div>
              <p className="hud-card-body">{injury.effect}</p>
              <p className="compendium-meta">
                <strong>Quick Fix:</strong> {injury.quickFix} · <strong>Tratamento:</strong>{' '}
                {injury.treatment}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

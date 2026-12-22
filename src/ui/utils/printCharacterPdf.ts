import { COMPENDIUM } from '@data/index';
import { serializeCharacterToJson, type CharacterRecord } from '@db/index';
import {
  computeCharacterDerived,
  computeNetrunningOverview,
  getPassiveRoleSkillBonus,
  getQuickhackDuration,
  getReputationTier,
  STAT_KEYS,
} from '@rules/index';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableCharacterHtml(character: CharacterRecord): string {
  const derived = computeCharacterDerived({
    stats: character.stats,
    currentHp: character.currentHp,
    currentHumanity: character.currentHumanity,
    cyberware: character.cyberware,
    maxHumanityModifier: character.maxHumanityModifier,
  });

  const netrunnerRole = character.roles.find((r) => r.roleName === 'Netrunner');
  const interfaceRank = netrunnerRole?.rank ?? 0;
  const netOverview = computeNetrunningOverview({
    interfaceRank,
    cyberware: character.cyberware,
    netrunning: character.netrunning,
  });

  const skillMap = new Map(character.skills.map((s) => [s.skillId, s]));
  const trainedSkills = COMPENDIUM.skills
    .map((def) => {
      const rec = skillMap.get(def.id);
      const level = rec?.level ?? 0;
      const mod = rec?.tempModifier ?? 0;
      const roleBonus = getPassiveRoleSkillBonus(character.roles, def.id).bonus;
      const statVal = derived.effectiveStats[def.stat];
      return {
        name: def.name,
        stat: def.stat,
        level,
        total: statVal + level + mod + roleBonus,
      };
    })
    .filter((s) => s.level > 0);

  const weapons = character.items.filter((i) => i.itemType === 'weapon');
  const armors = character.items.filter((i) => i.itemType === 'armor');
  const otherItems = character.items.filter(
    (i) => i.itemType !== 'weapon' && i.itemType !== 'armor',
  );

  const unlockedQuickhacks =
    character.era === '2070s' && interfaceRank > 0
      ? COMPENDIUM.quickhacks.filter((qh) => qh.requiredInterfaceRank <= interfaceRank)
      : [];

  const programs = character.netrunning.filter((n) => n.entryType === 'program');
  const hardware = character.netrunning.filter((n) => n.entryType === 'hardware');

  const rolesText = character.roles.map((r) => `${r.roleName} ${r.rank}`).join(' · ');
  const eraLabel = character.era === '2070s' ? 'Night City 2077 (CEMK)' : 'Time of the Red (2045)';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>RED_Deck — ${escapeHtml(character.handle)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      color: #111318;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.4;
    }
    .sheet { max-width: 800px; margin: 0 auto; padding: 12px; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 3px solid #c8102e;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .header h1 { margin: 0; font-size: 22px; letter-spacing: 0.04em; text-transform: uppercase; }
    .header .meta { color: #444; font-size: 11px; margin-top: 2px; }
    .era-tag {
      background: #c8102e;
      color: #fff;
      padding: 3px 8px;
      font-weight: 700;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      border-radius: 3px;
    }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
    .stats-row {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 4px;
      margin-bottom: 10px;
    }
    .stat-box {
      border: 1px solid #222;
      border-radius: 3px;
      text-align: center;
      padding: 4px 2px;
    }
    .stat-box span { display: block; font-size: 9px; font-weight: 700; color: #c8102e; }
    .stat-box strong { font-size: 14px; }
    .vitals-row {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 6px;
      margin-bottom: 12px;
    }
    .vital {
      background: #f5f5f7;
      border: 1px solid #d0d3da;
      border-radius: 3px;
      padding: 5px 6px;
      text-align: center;
    }
    .vital span { display: block; font-size: 9px; text-transform: uppercase; color: #555; }
    .vital strong { font-size: 12px; }
    section.block {
      border: 1px solid #d0d3da;
      border-radius: 4px;
      padding: 8px 10px;
      margin-bottom: 10px;
      break-inside: avoid;
    }
    section.block h2 {
      margin: 0 0 6px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #c8102e;
      border-bottom: 1px solid #e4e6ec;
      padding-bottom: 3px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th, td { text-align: left; padding: 3px 5px; border-bottom: 1px solid #eceef2; }
    th { font-size: 9.5px; text-transform: uppercase; color: #555; }
    .skills-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 3px 10px;
    }
    .skill-line {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px dotted #ddd;
      padding: 1px 0;
    }
    .pill-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .pill {
      border: 1px solid #c8cdd8;
      background: #f7f8fa;
      border-radius: 3px;
      padding: 2px 6px;
      font-size: 10px;
    }
    @media print {
      .sheet { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div>
        <h1>${escapeHtml(character.handle)}</h1>
        <div class="meta">
          ${character.realName ? `${escapeHtml(character.realName)} · ` : ''}${escapeHtml(rolesText)}
          · Reputação ${character.reputation} (${escapeHtml(getReputationTier(character.reputation))})
          · ${character.eurobucks.toLocaleString('pt-BR')} eb · ${character.improvementPoints} IP
          · ${escapeHtml(character.lifestyle)} / ${escapeHtml(character.housing)}
        </div>
      </div>
      <span class="era-tag">${escapeHtml(eraLabel)}</span>
    </header>

    <div class="stats-row">
      ${STAT_KEYS.map(
        (key) =>
          `<div class="stat-box"><span>${key}</span><strong>${derived.effectiveStats[key]}</strong></div>`,
      ).join('')}
    </div>

    <div class="vitals-row">
      <div class="vital"><span>HP</span><strong>${derived.currentHp}/${derived.maxHp}</strong></div>
      <div class="vital"><span>Ferido Grave</span><strong>≤ ${derived.seriouslyWoundedThreshold}</strong></div>
      <div class="vital"><span>Death Save</span><strong>&lt; ${derived.deathSave}</strong></div>
      <div class="vital"><span>Humanidade</span><strong>${derived.humanity.currentHumanity}/${derived.humanity.maxHumanity} (EMP ${derived.humanity.effectiveEmp})</strong></div>
      <div class="vital"><span>LUCK</span><strong>${character.currentLuck}/${derived.effectiveStats.LUCK}</strong></div>
      <div class="vital"><span>MOVE</span><strong>${derived.movement.metersPerTurn}m (${derived.movement.squaresPerTurn}q)</strong></div>
    </div>

    <section class="block">
      <h2>Perícias Treinadas (${trainedSkills.length})</h2>
      ${
        trainedSkills.length === 0
          ? '<p>Nenhuma perícia treinada.</p>'
          : `<div class="skills-grid">${trainedSkills
              .map(
                (s) =>
                  `<div class="skill-line"><span>${escapeHtml(s.name)} (${s.stat} +${s.level})</span><strong>${s.total}</strong></div>`,
              )
              .join('')}</div>`
      }
    </section>

    <div class="grid-2">
      <section class="block">
        <h2>Armas (${weapons.length})</h2>
        ${
          weapons.length === 0
            ? '<p>Nenhuma arma equipada.</p>'
            : `<table>
                <thead><tr><th>Arma</th><th>Dano</th><th>ROF</th><th>Munição</th><th>Rebuild</th></tr></thead>
                <tbody>
                  ${weapons
                    .map((w) => {
                      const dmg = typeof w.details.damage === 'string' ? w.details.damage : '3d6';
                      const rof = typeof w.details.rof === 'number' ? w.details.rof : 1;
                      const ammo =
                        w.ammoMax !== null ? `${w.ammoCurrent ?? w.ammoMax}/${w.ammoMax}` : '—';
                      return `<tr>
                        <td>${escapeHtml(w.name)}${w.isHomebrew ? ' (HB)' : ''}</td>
                        <td>${escapeHtml(dmg)}</td>
                        <td>${rof}</td>
                        <td>${escapeHtml(ammo)}</td>
                        <td>${w.rebuildType === 'none' ? '—' : escapeHtml(w.rebuildType.toUpperCase())}</td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>`
        }
      </section>

      <section class="block">
        <h2>Armaduras &amp; Ferimentos Críticos</h2>
        ${
          armors.length === 0
            ? '<p>Sem armadura.</p>'
            : `<table>
                <thead><tr><th>Armadura</th><th>SP Atual</th><th>Status</th></tr></thead>
                <tbody>
                  ${armors
                    .map(
                      (a) => `<tr>
                        <td>${escapeHtml(a.name)}</td>
                        <td>${a.spCurrent ?? a.spMax ?? 0}/${a.spMax ?? 0}</td>
                        <td>${a.equipped ? 'Equipada' : 'Guardada'}</td>
                      </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>`
        }
        ${
          character.injuries.length > 0
            ? `<div style="margin-top:6px;"><strong>Ferimentos Críticos:</strong> ${character.injuries
                .map((inj) => `${escapeHtml(inj.name)} (${escapeHtml(inj.status)})`)
                .join(' · ')}</div>`
            : ''
        }
      </section>
    </div>

    <section class="block">
      <h2>Cyberware &amp; Arquitetura Neuroport (${character.cyberware.length})</h2>
      ${
        character.cyberware.length === 0
          ? '<p>Nenhum cyberware instalado.</p>'
          : `<div class="pill-list">${character.cyberware
              .map(
                (cw) =>
                  `<span class="pill">${escapeHtml(cw.name)} (${cw.isFreeCreation ? 'Grátis' : `HL ${cw.humanityLoss}`})</span>`,
              )
              .join('')}</div>`
      }
      ${
        netOverview.neuroportArchitecture.length > 0
          ? `<div style="margin-top:6px;"><strong>Neuroport NET Architecture:</strong> ${netOverview.neuroportArchitecture
              .map(
                (f) =>
                  `Andar ${f.floor}: ${escapeHtml(f.label)}${f.dv !== null ? ` (DV${f.dv})` : ''}`,
              )
              .join(' → ')}</div>`
          : ''
      }
    </section>

    ${
      interfaceRank > 0 || character.netrunning.length > 0
        ? `<section class="block">
            <h2>Cyberdeck, Programas &amp; Quickhacks (Interface Rank ${interfaceRank})</h2>
            <p style="margin:0 0 5px;">
              <strong>Deck:</strong> ${escapeHtml(netOverview.slots.deckName ?? 'Nenhum')}
              (${netOverview.slots.totalUsedOnDeck}/${netOverview.slots.deckBaseSlots} slots) ·
              <strong>NET Actions:</strong> ${netOverview.netActionsPerTurn}/turno (Direta: ${netOverview.directConnectionNetActions}) ·
              <strong>Alcance:</strong> ${netOverview.quickhackRangeMeters}m Quickhack / ${netOverview.netArchRangeMeters}m Rede
            </p>
            ${
              programs.length > 0
                ? `<div class="pill-list" style="margin-bottom:5px;">${programs
                    .map(
                      (p) =>
                        `<span class="pill">[${escapeHtml(p.tier ?? 'Prog')}] ${escapeHtml(p.name)}${p.rezMax ? ` REZ ${p.rezCurrent ?? p.rezMax}/${p.rezMax}` : ''}</span>`,
                    )
                    .join('')}</div>`
                : ''
            }
            ${
              hardware.length > 0
                ? `<div class="pill-list" style="margin-bottom:5px;">${hardware
                    .map((h) => `<span class="pill">HW: ${escapeHtml(h.name)}</span>`)
                    .join('')}</div>`
                : ''
            }
            ${
              unlockedQuickhacks.length > 0
                ? `<table>
                    <thead><tr><th>Quickhack</th><th>Tier</th><th>DV</th><th>Duração</th></tr></thead>
                    <tbody>
                      ${unlockedQuickhacks
                        .map(
                          (qh) => `<tr>
                            <td>${escapeHtml(qh.name)}</td>
                            <td>${escapeHtml(qh.tier)}</td>
                            <td>DV${qh.dv}</td>
                            <td>${escapeHtml(getQuickhackDuration(qh.id))}</td>
                          </tr>`,
                        )
                        .join('')}
                    </tbody>
                  </table>`
                : ''
            }
          </section>`
        : ''
    }

    <div class="grid-2">
      <section class="block">
        <h2>Inventário &amp; Equipamentos (${otherItems.length})</h2>
        ${
          otherItems.length === 0
            ? '<p>Nenhum equipamento adicional.</p>'
            : `<div class="pill-list">${otherItems
                .map(
                  (i) =>
                    `<span class="pill">${escapeHtml(i.name)} ×${i.quantity}${i.isHomebrew ? ' (HB)' : ''}</span>`,
                )
                .join('')}</div>`
        }
      </section>

      <section class="block">
        <h2>Lifepath &amp; Notas</h2>
        ${
          character.lifepath.length === 0
            ? '<p>Lifepath não preenchido.</p>'
            : `<div>${character.lifepath
                .slice(0, 10)
                .map(
                  (lp) =>
                    `<div><strong>${escapeHtml(lp.fieldKey)}:</strong> ${escapeHtml(lp.value)}</div>`,
                )
                .join('')}</div>`
        }
        ${
          character.notes
            ? `<p style="margin-top:6px;"><strong>Notas:</strong> ${escapeHtml(character.notes)}</p>`
            : ''
        }
      </section>
    </div>
  </div>
</body>
</html>`;
}

export function exportCharacterToPdf(character: CharacterRecord): boolean {
  const html = buildPrintableCharacterHtml(character);
  const popup = typeof window !== 'undefined' ? window.open('', '_blank', 'width=900,height=1050') : null;
  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
    return true;
  }

  // Fallback for popup-blocked environments: hidden print iframe
  if (typeof document !== 'undefined') {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    setTimeout(() => iframe.remove(), 1000);
    return true;
  }

  return false;
}

export function downloadCharacterJson(character: CharacterRecord): void {
  const json = serializeCharacterToJson(character);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeName = character.handle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'edgerunner';
  anchor.href = url;
  anchor.download = `${safeName}-red-deck.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInMemoryStore, RedDeckStore, type EncounterParticipantRecord } from '@db/index';
import {
  activateSandevistanInEncounter,
  advanceEncounterTurn,
  applyDamageToParticipant,
  buildParticipantFromCharacter,
  rollAllInitiatives,
} from './encounter';

describe('Encounter & Combat Tracker Rules & SQLite Persistence', () => {
  let store: RedDeckStore;

  beforeEach(async () => {
    store = createInMemoryStore();
    await store.init();
  });

  afterEach(() => {
    store.close();
  });

  it('rolls initiative, jumps Sandevistan combatant to top, ticks conditions across rounds, and applies SP ablation', () => {
    const participants: EncounterParticipantRecord[] = [
      {
        id: 'p1',
        encounterId: 'e1',
        characterId: 'c1',
        name: 'David',
        kind: 'pc',
        refStat: 8,
        initiative: 0,
        hpCurrent: 40,
        hpMax: 40,
        spCurrent: 11,
        spMax: 11,
        moveStat: 6,
        hasSandevistan: true,
        sandevistanUsed: false,
        conditions: [{ id: 'cond-1', label: 'Overheat', roundsRemaining: 1 }],
        injuries: [],
        weaponSummary: 'Pistol',
        notes: 'Solo',
      },
      {
        id: 'p2',
        encounterId: 'e1',
        characterId: null,
        name: 'Booster Ganger',
        kind: 'npc',
        refStat: 6,
        initiative: 0,
        hpCurrent: 20,
        hpMax: 20,
        spCurrent: 4,
        spMax: 4,
        moveStat: 4,
        hasSandevistan: false,
        sandevistanUsed: false,
        conditions: [{ id: 'cond-2', label: 'Slow', roundsRemaining: 2 }],
        injuries: [],
        weaponSummary: 'VHP',
        notes: 'Mook',
      },
    ];

    // Roll initiative deterministically (first rolls 2 -> 10, second rolls 9 -> 15)
    let call = 0;
    const seq = [0.15, 0.85];
    const rolled = rollAllInitiatives(participants, () => seq[call++] ?? 0.5);
    expect(rolled[0].name).toBe('Booster Ganger');
    expect(rolled[0].initiative).toBe(15);
    expect(rolled[1].name).toBe('David');
    expect(rolled[1].initiative).toBe(10);

    // Activate Sandevistan for David -> jumps to top (16) and becomes active turn!
    const sandy = activateSandevistanInEncounter(rolled, 'p1');
    expect(sandy.participants[0].name).toBe('David');
    expect(sandy.participants[0].initiative).toBe(16);
    expect(sandy.nextActiveTurnIndex).toBe(0);

    // Apply 16 damage with Half SP (Melee/Tech) to Booster Ganger (SP 4 -> ceil(4/2)=2 -> 14 HP dmg, SP ablates to 3)
    const dmg = applyDamageToParticipant(sandy.participants[1], {
      rawDamage: 16,
      location: 'body',
      halfSp: true,
    });
    expect(dmg.hpDamage).toBe(14);
    expect(dmg.ablation).toBe(1);
    expect(dmg.updated.hpCurrent).toBe(6);
    expect(dmg.updated.spCurrent).toBe(3);

    // Advance turn twice -> wraps to Round 2, Overheat (1 rd) expires, Slow ticks from 2 -> 1
    const turn2 = advanceEncounterTurn({
      participants: sandy.participants,
      round: 1,
      activeTurnIndex: 0,
    });
    expect(turn2.round).toBe(1);
    expect(turn2.activeTurnIndex).toBe(1);

    const round2 = advanceEncounterTurn(turn2);
    expect(round2.round).toBe(2);
    expect(round2.activeTurnIndex).toBe(0);
    expect(round2.participants[0].conditions).toHaveLength(0);
    expect(round2.participants[1].conditions[0].roundsRemaining).toBe(1);
  });

  it('persists encounters in SQLite and builds PC participants directly from saved characters', async () => {
    const david = await store.characters.create({
      handle: 'David',
      primaryRole: 'Solo',
      era: '2070s',
    });
    await store.characters.update(david.id, {
      items: [
        {
          itemId: 'arm-light-armorjack',
          name: 'Light Armorjack',
          itemType: 'armor',
          era: '2070s',
          quantity: 1,
          equipped: true,
          isHomebrew: false,
          spMax: 11,
          spCurrent: 11,
          ammoCurrent: null,
          ammoMax: null,
          ammoType: null,
          rebuildType: 'none',
          details: {},
        },
      ],
    });

    const enc = await store.encounters.create('Emboscada Arasaka');
    const reloadedDavid = store.characters.getById(david.id)!;
    const pcParticipant = buildParticipantFromCharacter(reloadedDavid, enc.id);

    const saved = await store.encounters.save({
      id: enc.id,
      name: enc.name,
      round: 2,
      activeTurnIndex: 0,
      participants: [{ ...pcParticipant, initiative: 14, hpCurrent: 28, spCurrent: 10 }],
    });

    expect(saved.round).toBe(2);
    expect(saved.participants).toHaveLength(1);
    expect(saved.participants[0]).toMatchObject({
      name: 'David',
      characterId: david.id,
      hpCurrent: 28,
      spCurrent: 10,
    });

    expect(store.encounters.list()).toHaveLength(1);
    expect(await store.encounters.delete(enc.id)).toBe(true);
    expect(store.encounters.list()).toHaveLength(0);
  });
});

import { describe, expect, it } from 'vitest';
import { ALL_ROLE_NAMES } from '@db/types';
import {
  GENERAL_LIFEPATH_FIELDS,
  hydrateLifepathFromRecords,
  ROLE_LIFEPATH_FIELDS,
  rollContact,
  rollFullLifepath,
  serializeLifepathToRecords,
} from './lifepath';

describe('Lifepath Tables, Rollers & SQLite Serialization', () => {
  it('provides all 13 General Lifepath tables with complete dice options', () => {
    expect(GENERAL_LIFEPATH_FIELDS).toHaveLength(13);
    for (const field of GENERAL_LIFEPATH_FIELDS) {
      if (field.diceLabel === '2d6') {
        expect(field.options).toHaveLength(11);
      } else if (field.diceLabel === '1d10') {
        expect(field.options).toHaveLength(10);
      }
    }
  });

  it('provides 3 Role-Specific Lifepath tables (1d6) for every single Role', () => {
    for (const role of ALL_ROLE_NAMES) {
      const fields = ROLE_LIFEPATH_FIELDS[role];
      expect(fields, `Missing lifepath fields for ${role}`).toHaveLength(3);
      for (const field of fields) {
        expect(field.options).toHaveLength(6);
      }
    }
  });

  it('rolls complete lifepath and round-trips cleanly through serialization/hydration', () => {
    const rolled = rollFullLifepath('Netrunner', () => 0.45);
    rolled.generalNotes = 'Cresceu em Watson e fugiu da NetWatch.';
    const extraFriend = rollContact('friend', () => 0.2);
    extraFriend.name = 'Viktor';
    extraFriend.notes = 'Ripperdoc de confiança';
    rolled.contacts.push(extraFriend);

    const records = serializeLifepathToRecords(rolled).map((r, idx) => ({
      ...r,
      id: `rec-${idx}`,
      characterId: 'char-1',
    }));

    const hydrated = hydrateLifepathFromRecords('Netrunner', records);

    expect(hydrated.general.cultural_origin).toBe(rolled.general.cultural_origin);
    expect(hydrated.roleFields.netrunner_type).toBe(rolled.roleFields.netrunner_type);
    expect(hydrated.generalNotes).toBe('Cresceu em Watson e fugiu da NetWatch.');
    expect(hydrated.contacts).toHaveLength(rolled.contacts.length);
    const viktor = hydrated.contacts.find((c) => c.name === 'Viktor');
    expect(viktor).toBeDefined();
    expect(viktor?.circle.length).toBeGreaterThan(0);
    expect(viktor?.notes).toBe('Ripperdoc de confiança');
  });
});

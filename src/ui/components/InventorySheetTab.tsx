import { useMemo, useState, type FormEvent } from 'react';
import {
  Backpack,
  Coins,
  Dices,
  Flame,
  Home,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { COMPENDIUM } from '@data/index';
import type {
  CharacterItemRecord,
  CharacterTransactionRecord,
  CyberwareCategory,
  HumanitySourceType,
  ItemType,
  RebuildType,
  TransactionCategory,
} from '@db/types';
import {
  calculatePurchasePrice,
  getMonthlyUpkeepCost,
  getWeaponAttachmentSlots,
  HOUSING_OPTIONS,
  LIFESTYLE_OPTIONS,
  rollHumanityDice,
  validateWeaponRebuild,
} from '@rules/index';

type ShopCategory = 'weapon' | 'armor' | 'attachment' | 'gear' | 'drug' | 'cyberware';

interface ShopEntry {
  id: string;
  name: string;
  category: ShopCategory;
  priceCategory: string;
  baseCost: number;
  summary: string;
  createPayload: () =>
    | {
        kind: 'item';
        item: Omit<CharacterItemRecord, 'id' | 'characterId'>;
      }
    | {
        kind: 'cyberware';
        cyberwareDefId: string;
      };
}

interface InventorySheetTabProps {
  eurobucks: number;
  lifestyle: string;
  housing: string;
  items: CharacterItemRecord[];
  transactions: CharacterTransactionRecord[];
  onRecordWalletTransaction: (params: {
    delta: number;
    description: string;
    category: TransactionCategory;
  }) => Promise<void>;
  onUpdateLifestyleHousing: (lifestyle: string, housing: string) => Promise<void>;
  onApplyMonthlyHumanity: (params: {
    delta: number;
    reason: string;
    sourceType: HumanitySourceType;
  }) => Promise<void>;
  onPurchaseItem: (params: {
    cost: number;
    description: string;
    item?: Omit<CharacterItemRecord, 'id' | 'characterId'>;
    cyberwareDefId?: string;
  }) => Promise<void>;
  onUpdateItem: (itemId: string, patch: Partial<CharacterItemRecord>) => Promise<void>;
  onRemoveItem: (itemId: string, name: string) => Promise<void>;
  onCreateHomebrewItem: (
    item: Omit<CharacterItemRecord, 'id' | 'characterId'>,
  ) => Promise<void>;
  onCreateHomebrewCyberware: (params: {
    name: string;
    category: CyberwareCategory;
    humanityLossDice: string;
    optionSlotsUsed: number;
    description: string;
  }) => Promise<void>;
  onAttackWeapon: (item: CharacterItemRecord) => void;
  onDamageWeapon: (item: CharacterItemRecord, formula: string) => void;
}

const WEAPON_SKILL_OPTIONS = [
  { id: 'handgun', label: 'Handgun (REF)' },
  { id: 'shoulder-arms', label: 'Shoulder Arms (REF)' },
  { id: 'autofire', label: 'Autofire (REF)' },
  { id: 'heavy-weapons', label: 'Heavy Weapons (REF)' },
  { id: 'archery', label: 'Archery (REF)' },
  { id: 'melee-weapon', label: 'Melee Weapon (DEX)' },
];

export function InventorySheetTab({
  eurobucks,
  lifestyle,
  housing,
  items,
  transactions,
  onRecordWalletTransaction,
  onUpdateLifestyleHousing,
  onApplyMonthlyHumanity,
  onPurchaseItem,
  onUpdateItem,
  onRemoveItem,
  onCreateHomebrewItem,
  onCreateHomebrewCyberware,
  onAttackWeapon,
  onDamageWeapon,
}: InventorySheetTabProps) {
  // Wallet quick form
  const [txAmount, setTxAmount] = useState('500');
  const [txDesc, setTxDesc] = useState('Pagamento de Gig');
  const [txCategory, setTxCategory] = useState<TransactionCategory>('gig');

  // Shop state
  const [shopCategory, setShopCategory] = useState<ShopCategory>('weapon');
  const [shopQuery, setShopQuery] = useState('');
  const [expanded2077, setExpanded2077] = useState(false);

  // Rebuild warning
  const [rebuildError, setRebuildError] = useState<string | null>(null);

  // Homebrew form state
  const [hbKind, setHbKind] = useState<'weapon' | 'armor' | 'attachment' | 'gear' | 'cyberware'>(
    'weapon',
  );
  const [hbName, setHbName] = useState('');
  const [hbDamage, setHbDamage] = useState('4d6');
  const [hbRof, setHbRof] = useState('1');
  const [hbMag, setHbMag] = useState('12');
  const [hbSkillId, setHbSkillId] = useState('handgun');
  const [hbRebuild, setHbRebuild] = useState<RebuildType>('none');
  const [hbSp, setHbSp] = useState('11');
  const [hbNotes, setHbNotes] = useState('');
  const [hbCwCategory, setHbCwCategory] = useState<CyberwareCategory>('neuralware');
  const [hbCwHl, setHbCwHl] = useState('2d6');

  const lifestyleObj = LIFESTYLE_OPTIONS.find((l) => l.name === lifestyle) ?? LIFESTYLE_OPTIONS[0];
  const housingObj = HOUSING_OPTIONS.find((h) => h.name === housing) ?? HOUSING_OPTIONS[1];
  const monthlyUpkeep = getMonthlyUpkeepCost(lifestyleObj.name, housingObj.name);

  const shopCatalog = useMemo<ShopEntry[]>(() => {
    const entries: ShopEntry[] = [];

    for (const w of COMPENDIUM.weapons) {
      entries.push({
        id: w.id,
        name: w.name,
        category: 'weapon',
        priceCategory: w.priceCategory,
        baseCost: w.cost,
        summary: `${w.damage} · ROF ${w.rof}${w.rebuildClass ? ` · ${w.rebuildClass.toUpperCase()}` : ''}`,
        createPayload: () => ({
          kind: 'item',
          item: {
            itemId: w.id,
            name: w.name,
            itemType: 'weapon',
            era: w.source === 'edgerunners' ? '2070s' : '2045',
            quantity: 1,
            equipped: true,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: w.magazine,
            ammoMax: w.magazine,
            ammoType: w.rebuildClass === 'smart' ? 'Improved Smart' : w.magazine ? 'Padrão' : null,
            rebuildType: w.rebuildClass ?? 'none',
            details: {
              damage: w.damage,
              rof: w.rof,
              skillId: w.skillId,
              isExotic: w.category === 'exotic',
            },
          },
        }),
      });
    }

    for (const a of COMPENDIUM.armors) {
      entries.push({
        id: a.id,
        name: a.name,
        category: 'armor',
        priceCategory: a.priceCategory,
        baseCost: a.cost,
        summary: `SP ${a.sp}${a.armorPenalty ? ` · Pen ${a.armorPenalty}` : ''}`,
        createPayload: () => ({
          kind: 'item',
          item: {
            itemId: a.id,
            name: a.name,
            itemType: 'armor',
            era: '2070s',
            quantity: 1,
            equipped: !a.isShield,
            isHomebrew: false,
            spMax: a.sp,
            spCurrent: a.sp,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none',
            details: {
              armorPenalty: a.armorPenalty,
              isShield: Boolean(a.isShield),
            },
          },
        }),
      });
    }

    for (const att of COMPENDIUM.weaponAttachments) {
      entries.push({
        id: att.id,
        name: att.name,
        category: 'attachment',
        priceCategory: att.priceCategory,
        baseCost: att.cost,
        summary: `${att.slotsRequired} slot(s) · ${att.effect}`,
        createPayload: () => ({
          kind: 'item',
          item: {
            itemId: att.id,
            name: att.name,
            itemType: 'attachment',
            era: '2070s',
            quantity: 1,
            equipped: false,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none',
            details: { slotsRequired: att.slotsRequired, effect: att.effect },
          },
        }),
      });
    }

    for (const g of COMPENDIUM.gear) {
      entries.push({
        id: g.id,
        name: g.name,
        category: 'gear',
        priceCategory: g.priceCategory,
        baseCost: g.cost,
        summary: g.description,
        createPayload: () => ({
          kind: 'item',
          item: {
            itemId: g.id,
            name: g.name,
            itemType: g.category === 'fashion' ? 'fashion' : 'gear',
            era: '2070s',
            quantity: 1,
            equipped: false,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none',
            details: { description: g.description },
          },
        }),
      });
    }

    for (const d of COMPENDIUM.streetDrugs) {
      entries.push({
        id: d.id,
        name: d.name,
        category: 'drug',
        priceCategory: d.priceCategory,
        baseCost: d.cost,
        summary: d.primaryEffect,
        createPayload: () => ({
          kind: 'item',
          item: {
            itemId: d.id,
            name: d.name,
            itemType: 'drug',
            era: '2070s',
            quantity: 1,
            equipped: false,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none',
            details: { primaryEffect: d.primaryEffect, secondaryEffect: d.secondaryEffect },
          },
        }),
      });
    }

    for (const cw of COMPENDIUM.cyberware) {
      entries.push({
        id: cw.id,
        name: cw.name,
        category: 'cyberware',
        priceCategory: cw.priceCategory,
        baseCost: cw.cost,
        summary: `${cw.category} · HL ${cw.humanityLossDice} · ${cw.install}`,
        createPayload: () => ({
          kind: 'cyberware',
          cyberwareDefId: cw.id,
        }),
      });
    }

    return entries;
  }, []);

  const filteredShop = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    return shopCatalog
      .filter((entry) => entry.category === shopCategory)
      .filter((entry) => !q || entry.name.toLowerCase().includes(q) || entry.summary.toLowerCase().includes(q))
      .slice(0, 18);
  }, [shopCatalog, shopCategory, shopQuery]);

  async function handleCustomTransaction(sign: 1 | -1) {
    const val = Math.abs(Math.floor(Number(txAmount) || 0));
    if (val <= 0) return;
    await onRecordWalletTransaction({
      delta: sign * val,
      description: txDesc.trim() || (sign > 0 ? 'Crédito em Eurobucks' : 'Despesa em Eurobucks'),
      category: txCategory,
    });
  }

  async function handlePayMonthlyRent() {
    if (monthlyUpkeep <= 0) return;
    await onRecordWalletTransaction({
      delta: -monthlyUpkeep,
      description: `Aluguel mensal (${lifestyleObj.name} + ${housingObj.name})`,
      category: 'rent',
    });
  }

  async function handleApplyMonthlyHumanityCheck() {
    let totalDelta = 0;
    const parts: string[] = [];

    if (lifestyleObj.humanityDice && lifestyleObj.humanityDirection) {
      const rolled = rollHumanityDice(lifestyleObj.humanityDice);
      const signed = lifestyleObj.humanityDirection === 'gain' ? rolled : -rolled;
      totalDelta += signed;
      parts.push(`${lifestyleObj.name} (${signed >= 0 ? `+${signed}` : signed})`);
    }
    if (housingObj.humanityDice && housingObj.humanityDirection) {
      const rolled = rollHumanityDice(housingObj.humanityDice);
      const signed = housingObj.humanityDirection === 'gain' ? rolled : -rolled;
      totalDelta += signed;
      parts.push(`${housingObj.name} (${signed >= 0 ? `+${signed}` : signed})`);
    }

    if (parts.length === 0) {
      return;
    }

    await onApplyMonthlyHumanity({
      delta: totalDelta,
      reason: `Check Mensal 2077: ${parts.join(' + ')}`,
      sourceType: totalDelta >= 0 ? 'environment_gain' : 'environment_loss',
    });
  }

  async function handleApplyRebuild(weapon: CharacterItemRecord, target: RebuildType) {
    const validation = validateWeaponRebuild(weapon, target);
    if (!validation.allowed) {
      setRebuildError(validation.reason ?? 'Não foi possível aplicar este Rebuild.');
      return;
    }
    setRebuildError(null);
    await onUpdateItem(weapon.id, {
      rebuildType: target,
      ammoType:
        target === 'smart' && weapon.ammoMax !== null
          ? 'Improved Smart'
          : weapon.ammoType,
    });
  }

  async function handleSubmitHomebrew(event: FormEvent) {
    event.preventDefault();
    const cleanName = hbName.trim();
    if (!cleanName) return;

    if (hbKind === 'cyberware') {
      await onCreateHomebrewCyberware({
        name: cleanName,
        category: hbCwCategory,
        humanityLossDice: hbCwHl,
        optionSlotsUsed: 1,
        description: hbNotes.trim() || 'Cyberware customizado da campanha.',
      });
    } else {
      const itemType: ItemType = hbKind;
      const magNum = hbKind === 'weapon' && Number(hbMag) > 0 ? Number(hbMag) : null;
      const spNum = hbKind === 'armor' ? Math.max(0, Number(hbSp) || 0) : null;

      await onCreateHomebrewItem({
        itemId: `homebrew-${Date.now().toString(36)}`,
        name: cleanName,
        itemType,
        era: '2070s',
        quantity: 1,
        equipped: hbKind === 'weapon' || hbKind === 'armor',
        isHomebrew: true,
        spMax: spNum,
        spCurrent: spNum,
        ammoCurrent: magNum,
        ammoMax: magNum,
        ammoType:
          hbKind === 'weapon' && magNum !== null
            ? hbRebuild === 'smart'
              ? 'Improved Smart'
              : 'Padrão'
            : null,
        rebuildType: hbKind === 'weapon' ? hbRebuild : 'none',
        details:
          hbKind === 'weapon'
            ? {
                damage: hbDamage.trim() || '3d6',
                rof: Math.max(1, Number(hbRof) || 1),
                skillId: hbSkillId,
                notes: hbNotes.trim(),
              }
            : {
                description: hbNotes.trim() || 'Item customizado (Homebrew).',
              },
      });
    }

    setHbName('');
    setHbNotes('');
  }

  return (
    <div className="compendium-stack">
      {/* Row 1: Wallet + Lifestyle & Housing */}
      <div className="hud-grid">
        {/* Eurobucks Wallet */}
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Coins size={16} aria-hidden="true" /> Carteira de Eurobucks
            </h2>
            <span className="hud-badge">{eurobucks.toLocaleString('pt-BR')} eb</span>
          </div>

          <div className="header-actions">
            {[100, 500, 1000].map((val) => (
              <button
                key={val}
                type="button"
                className="btn-secondary"
                onClick={() =>
                  void onRecordWalletTransaction({
                    delta: val,
                    description: `Pagamento rápido (+${val} eb)`,
                    category: 'gig',
                  })
                }
              >
                +{val} eb
              </button>
            ))}
            <button
              type="button"
              className="btn-secondary"
              disabled={eurobucks < 100}
              onClick={() =>
                void onRecordWalletTransaction({
                  delta: -100,
                  description: 'Despesa rápida (-100 eb)',
                  category: 'general',
                })
              }
            >
              -100 eb
            </button>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Valor (eb)</span>
              <input
                type="number"
                min={1}
                aria-label="Valor da transação em Eurobucks"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>Categoria</span>
              <select
                aria-label="Categoria da transação"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value as TransactionCategory)}
              >
                <option value="gig">Gig / Pagamento</option>
                <option value="purchase">Compra</option>
                <option value="rent">Aluguel / Lifestyle</option>
                <option value="sale">Venda</option>
                <option value="general">Geral</option>
              </select>
            </label>
          </div>

          <label className="form-field">
            <span>Descrição</span>
            <input
              type="text"
              aria-label="Descrição da transação"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
            />
          </label>

          <div className="header-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleCustomTransaction(1)}
            >
              + Receber
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleCustomTransaction(-1)}
            >
              − Debitar
            </button>
          </div>

          {transactions.length > 0 && (
            <ul className="dice-history-list" style={{ marginTop: '0.35rem' }}>
              {transactions.slice(0, 6).map((tx) => (
                <li key={tx.id} className="dice-history-item">
                  <span>{tx.description}</span>
                  <strong>{tx.delta >= 0 ? `+${tx.delta} eb` : `${tx.delta} eb`}</strong>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* Lifestyle & Housing */}
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Home size={16} aria-hidden="true" /> Lifestyle &amp; Moradia Mensal
            </h2>
            <span className="hud-badge">{monthlyUpkeep.toLocaleString('pt-BR')} eb/mês</span>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Lifestyle</span>
              <select
                aria-label="Selecionar Lifestyle mensal"
                value={lifestyleObj.name}
                onChange={(e) => void onUpdateLifestyleHousing(e.target.value, housingObj.name)}
              >
                {LIFESTYLE_OPTIONS.map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.name} ({opt.monthlyCost} eb)
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Moradia (Housing)</span>
              <select
                aria-label="Selecionar Moradia mensal"
                value={housingObj.name}
                onChange={(e) => void onUpdateLifestyleHousing(lifestyleObj.name, e.target.value)}
              >
                {HOUSING_OPTIONS.map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.name} ({opt.monthlyCost} eb)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="compendium-meta">
            <strong>{lifestyleObj.name}:</strong> {lifestyleObj.humanityHint}
            <br />
            <strong>{housingObj.name}:</strong> {housingObj.humanityHint}
          </p>

          <div className="header-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={eurobucks < monthlyUpkeep}
              onClick={() => void handlePayMonthlyRent()}
            >
              <Coins size={14} aria-hidden="true" />
              Pagar Mensalidade ({monthlyUpkeep} eb)
            </button>
            {(lifestyleObj.humanityDice || housingObj.humanityDice) && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void handleApplyMonthlyHumanityCheck()}
              >
                <Sparkles size={14} aria-hidden="true" />
                Check Mensal de Humanidade
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Row 2: Shop / Quick Buy from Compendium */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <ShoppingBag size={16} aria-hidden="true" /> Loja / Night Market &amp; Compra Corporativa
          </h2>
          <label className="inline-check">
            <input
              type="checkbox"
              checked={expanded2077}
              onChange={(e) => setExpanded2077(e.target.checked)}
            />
            <span>Expanded Availability 2070s (2× preço)</span>
          </label>
        </div>

        <div className="toolbar" style={{ marginBottom: 0 }}>
          <select
            className="toolbar-select"
            aria-label="Categoria da loja"
            value={shopCategory}
            onChange={(e) => setShopCategory(e.target.value as ShopCategory)}
          >
            <option value="weapon">Armas</option>
            <option value="armor">Armaduras &amp; Escudos</option>
            <option value="attachment">Anexos de Armas</option>
            <option value="gear">Equipamentos &amp; Fashion</option>
            <option value="drug">Street Drugs</option>
            <option value="cyberware">Cyberware</option>
          </select>

          <label className="search-box">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar item na loja"
              placeholder="Filtrar itens do compêndio..."
              value={shopQuery}
              onChange={(e) => setShopQuery(e.target.value)}
            />
          </label>
        </div>

        <div className="skill-editor-grid">
          {filteredShop.map((entry) => {
            const finalPrice = calculatePurchasePrice(entry.baseCost, expanded2077);
            const canAfford = eurobucks >= finalPrice;
            return (
              <div key={entry.id} className="skill-row-card sheet-skill-card">
                <div className="skill-row-info">
                  <strong>{entry.name}</strong>
                  <span className="char-role-line">
                    {entry.priceCategory} · <strong>{finalPrice.toLocaleString('pt-BR')} eb</strong>
                    {expanded2077 ? ' (2× 2070s)' : ''}
                  </span>
                  <span className="compendium-meta">{entry.summary}</span>
                </div>
                <button
                  type="button"
                  className="ip-upgrade-btn"
                  disabled={!canAfford}
                  aria-label={`Comprar ${entry.name}`}
                  onClick={() => {
                    const payload = entry.createPayload();
                    if (payload.kind === 'item') {
                      void onPurchaseItem({
                        cost: finalPrice,
                        description: `Compra: ${entry.name}${expanded2077 ? ' (Expanded 2070s 2×)' : ''}`,
                        item: payload.item,
                      });
                    } else {
                      void onPurchaseItem({
                        cost: finalPrice,
                        description: `Compra Cyberware: ${entry.name}${expanded2077 ? ' (Expanded 2070s 2×)' : ''}`,
                        cyberwareDefId: payload.cyberwareDefId,
                      });
                    }
                  }}
                >
                  Comprar ({finalPrice} eb)
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 3: Character Inventory + Weapon Rebuild Slot Validation */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Backpack size={16} aria-hidden="true" /> Inventário &amp; Rebuilds ({items.length})
          </h2>
        </div>

        {rebuildError && (
          <div className="hud-banner is-error" role="alert">
            <span>{rebuildError}</span>
          </div>
        )}

        {items.length === 0 ? (
          <p className="compendium-meta">
            Nenhum item no inventário. Compre na loja acima ou crie um item Homebrew abaixo.
          </p>
        ) : (
          <div className="skill-editor-grid">
            {items.map((item) => {
              const isWeapon = item.itemType === 'weapon';
              const damageFormula =
                typeof item.details.damage === 'string' ? item.details.damage : '3d6';
              const slots = isWeapon ? getWeaponAttachmentSlots(item) : null;

              return (
                <div key={item.id} className="skill-row-card sheet-skill-card">
                  <div className="skill-row-info">
                    <strong>
                      {item.name}
                      {item.isHomebrew ? ' · Homebrew' : ''}
                    </strong>
                    <span className="char-role-line">
                      {isWeapon ? damageFormula : item.itemType}
                      {item.rebuildType !== 'none' ? ` · ${item.rebuildType.toUpperCase()}` : ''}
                      {item.spMax !== null ? ` · SP ${item.spCurrent ?? item.spMax}/${item.spMax}` : ''}
                      {item.ammoMax !== null
                        ? ` · Munição ${item.ammoCurrent ?? item.ammoMax}/${item.ammoMax}`
                        : ''}
                      {slots && slots.maxSlots > 0
                        ? ` · Slots ${slots.usedSlots}/${slots.maxSlots}`
                        : ''}
                    </span>
                  </div>

                  <div className="sheet-skill-actions">
                    {isWeapon && (
                      <>
                        <select
                          className="char-folder-select"
                          style={{ width: '115px' }}
                          aria-label={`Rebuild 2070s de ${item.name}`}
                          value={item.rebuildType}
                          onChange={(e) =>
                            void handleApplyRebuild(item, e.target.value as RebuildType)
                          }
                        >
                          <option value="none">Sem Rebuild</option>
                          <option value="power">Power (2 slots)</option>
                          <option value="smart">Smart (2 slots)</option>
                          <option value="tech">Tech (2 slots)</option>
                        </select>
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          aria-label={`Atacar com ${item.name}`}
                          onClick={() => onAttackWeapon(item)}
                        >
                          <Dices size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          aria-label={`Dano de ${item.name}`}
                          onClick={() => onDamageWeapon(item, damageFormula)}
                        >
                          <Flame size={12} aria-hidden="true" />
                        </button>
                      </>
                    )}

                    <div className="mini-step" title="Quantidade">
                      <button
                        type="button"
                        aria-label={`Diminuir quantidade de ${item.name}`}
                        disabled={item.quantity <= 1}
                        onClick={() =>
                          void onUpdateItem(item.id, { quantity: Math.max(1, item.quantity - 1) })
                        }
                      >
                        −
                      </button>
                      <span>×{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Aumentar quantidade de ${item.name}`}
                        onClick={() => void onUpdateItem(item.id, { quantity: item.quantity + 1 })}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className={item.equipped ? 'ip-upgrade-btn' : 'btn-secondary'}
                      style={{ padding: '0.26rem 0.5rem', fontSize: '0.72rem' }}
                      onClick={() => void onUpdateItem(item.id, { equipped: !item.equipped })}
                    >
                      {item.equipped ? 'Equipado' : 'Guardado'}
                    </button>

                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Remover ${item.name}`}
                      onClick={() => void onRemoveItem(item.id, item.name)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Row 4: Custom / Homebrew Item Creator */}
      <form className="hud-panel form-panel" style={{ marginBottom: 0 }} onSubmit={handleSubmitHomebrew}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Wrench size={16} aria-hidden="true" /> Criar Item Customizado (Homebrew)
          </h2>
          <span className="hud-badge">Salvo no SQLite</span>
        </div>

        <div className="form-grid">
          <label className="form-field">
            <span>Tipo</span>
            <select
              aria-label="Tipo de item Homebrew"
              value={hbKind}
              onChange={(e) =>
                setHbKind(e.target.value as 'weapon' | 'armor' | 'attachment' | 'gear' | 'cyberware')
              }
            >
              <option value="weapon">Arma</option>
              <option value="armor">Armadura</option>
              <option value="attachment">Anexo</option>
              <option value="gear">Equipamento / Gear</option>
              <option value="cyberware">Cyberware</option>
            </select>
          </label>

          <label className="form-field">
            <span>Nome do Item</span>
            <input
              type="text"
              required
              aria-label="Nome do item Homebrew"
              placeholder="Ex: Malorian Custom, Jaqueta da Gangue..."
              value={hbName}
              onChange={(e) => setHbName(e.target.value)}
            />
          </label>

          {hbKind === 'weapon' && (
            <>
              <label className="form-field">
                <span>Dano (ex: 4d6)</span>
                <input
                  type="text"
                  aria-label="Dano da arma Homebrew"
                  value={hbDamage}
                  onChange={(e) => setHbDamage(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>ROF</span>
                <input
                  type="number"
                  min={1}
                  max={2}
                  aria-label="ROF da arma Homebrew"
                  value={hbRof}
                  onChange={(e) => setHbRof(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>Munição (0 = Melee)</span>
                <input
                  type="number"
                  min={0}
                  aria-label="Munição da arma Homebrew"
                  value={hbMag}
                  onChange={(e) => setHbMag(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>Perícia</span>
                <select
                  aria-label="Perícia da arma Homebrew"
                  value={hbSkillId}
                  onChange={(e) => setHbSkillId(e.target.value)}
                >
                  {WEAPON_SKILL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Rebuild 2070s</span>
                <select
                  aria-label="Rebuild da arma Homebrew"
                  value={hbRebuild}
                  onChange={(e) => setHbRebuild(e.target.value as RebuildType)}
                >
                  <option value="none">Nenhum</option>
                  <option value="power">Power</option>
                  <option value="smart">Smart</option>
                  <option value="tech">Tech</option>
                </select>
              </label>
            </>
          )}

          {hbKind === 'armor' && (
            <label className="form-field">
              <span>SP (Stopping Power)</span>
              <input
                type="number"
                min={1}
                max={20}
                aria-label="SP da armadura Homebrew"
                value={hbSp}
                onChange={(e) => setHbSp(e.target.value)}
              />
            </label>
          )}

          {hbKind === 'cyberware' && (
            <>
              <label className="form-field">
                <span>Categoria</span>
                <select
                  aria-label="Categoria de cyberware Homebrew"
                  value={hbCwCategory}
                  onChange={(e) => setHbCwCategory(e.target.value as CyberwareCategory)}
                >
                  <option value="neuralware">Neuralware</option>
                  <option value="cyberoptics">Cyberoptics</option>
                  <option value="cyberaudio">Cyberaudio</option>
                  <option value="internal">Internal</option>
                  <option value="external">External</option>
                  <option value="cyberlimb">Cyberlimb</option>
                  <option value="fashionware">Fashionware</option>
                </select>
              </label>
              <label className="form-field">
                <span>Perda de Humanidade</span>
                <select
                  aria-label="Humanity Loss do cyberware Homebrew"
                  value={hbCwHl}
                  onChange={(e) => setHbCwHl(e.target.value)}
                >
                  <option value="0">0 (Fashionware)</option>
                  <option value="1d6">1d6</option>
                  <option value="2d6">2d6</option>
                  <option value="3d6">3d6</option>
                  <option value="4d6">4d6</option>
                </select>
              </label>
            </>
          )}
        </div>

        <label className="form-field">
          <span>Efeito / Notas</span>
          <input
            type="text"
            aria-label="Notas do item Homebrew"
            placeholder="Descreva regras especiais ou modificações..."
            value={hbNotes}
            onChange={(e) => setHbNotes(e.target.value)}
          />
        </label>

        <div className="form-actions">
          <button type="submit" className="btn-primary">
            <Plus size={15} aria-hidden="true" />
            Adicionar Item Homebrew
          </button>
        </div>
      </form>
    </div>
  );
}

import { Dices, HeartCrack, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import {
  createEmptyLifepathState,
  GENERAL_LIFEPATH_FIELDS,
  ROLE_LIFEPATH_FIELDS,
  rollContact,
  rollFullLifepath,
  rollLifepathField,
  type LifepathContact,
  type LifepathFieldSpec,
  type LifepathState,
} from '@data/index';
import type { RoleName } from '@db/types';

interface LifepathEditorProps {
  role: RoleName;
  value: LifepathState;
  onChange: (next: LifepathState) => void;
}

const CONTACT_KIND_LABELS: Record<LifepathContact['kind'], string> = {
  friend: 'Amigo',
  enemy: 'Inimigo',
  romance: 'Romance Trágico',
};

export function LifepathEditor({ role, value, onChange }: LifepathEditorProps) {
  const roleFields = ROLE_LIFEPATH_FIELDS[role];

  function updateGeneral(key: string, nextVal: string) {
    onChange({
      ...value,
      general: { ...value.general, [key]: nextVal },
    });
  }

  function updateRoleField(key: string, nextVal: string) {
    onChange({
      ...value,
      roleFields: { ...value.roleFields, [key]: nextVal },
    });
  }

  function handleRollField(section: 'general' | 'role', field: LifepathFieldSpec) {
    const rolled = rollLifepathField(field);
    if (section === 'general') {
      updateGeneral(field.key, rolled);
    } else {
      updateRoleField(field.key, rolled);
    }
  }

  function addRolledContact(kind: LifepathContact['kind']) {
    onChange({
      ...value,
      contacts: [...value.contacts, rollContact(kind)],
    });
  }

  function updateContact(id: string, patch: Partial<LifepathContact>) {
    onChange({
      ...value,
      contacts: value.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  }

  function removeContact(id: string) {
    onChange({
      ...value,
      contacts: value.contacts.filter((c) => c.id !== id),
    });
  }

  return (
    <div className="compendium-stack">
      <div className="hud-banner">
        <div>
          <strong>Histórico de Night City (Lifepath):</strong> Role todas as tabelas de uma vez ou
          escolha manualmente cada detalhe da origem, estilo, Role e contatos do personagem.
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => onChange(rollFullLifepath(role))}
          >
            <Dices size={15} aria-hidden="true" />
            Rolar Lifepath Completo
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onChange(createEmptyLifepathState(role))}
          >
            Limpar
          </button>
        </div>
      </div>

      {/* Role-Specific Lifepath */}
      <div className="hud-panel form-panel">
        <div className="hud-card-header">
          <h2 className="compendium-section-title">Lifepath da Role — {role}</h2>
          <span className="hud-badge">Exclusivo {role}</span>
        </div>

        <div className="lifepath-grid">
          {roleFields.map((field) => {
            const currentVal = value.roleFields[field.key] ?? '';
            return (
              <div key={field.key} className="lifepath-field-card">
                <div className="lifepath-field-head">
                  <label htmlFor={`lp-role-${field.key}`}>{field.label}</label>
                  <button
                    type="button"
                    className="icon-btn"
                    title={`Rolar ${field.label} (${field.diceLabel})`}
                    aria-label={`Rolar ${field.label}`}
                    onClick={() => handleRollField('role', field)}
                  >
                    <Dices size={14} aria-hidden="true" />
                  </button>
                </div>

                <select
                  id={`lp-role-${field.key}`}
                  className="lifepath-select"
                  value={field.options.includes(currentVal) ? currentVal : ''}
                  onChange={(e) => updateRoleField(field.key, e.target.value)}
                >
                  <option value="">Escolher ou rolar ({field.diceLabel})...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  className="lifepath-input"
                  aria-label={`Texto personalizado de ${field.label}`}
                  placeholder="Ou escreva sua própria versão..."
                  value={currentVal}
                  onChange={(e) => updateRoleField(field.key, e.target.value)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* General Lifepath */}
      <div className="hud-panel form-panel">
        <div className="hud-card-header">
          <h2 className="compendium-section-title">Histórico Pessoal &amp; Origens</h2>
          <span className="hud-badge">{GENERAL_LIFEPATH_FIELDS.length} Tabelas</span>
        </div>

        <div className="lifepath-grid">
          {GENERAL_LIFEPATH_FIELDS.map((field) => {
            const currentVal = value.general[field.key] ?? '';
            return (
              <div key={field.key} className="lifepath-field-card">
                <div className="lifepath-field-head">
                  <label htmlFor={`lp-gen-${field.key}`}>{field.label}</label>
                  <button
                    type="button"
                    className="icon-btn"
                    title={`Rolar ${field.label} (${field.diceLabel})`}
                    aria-label={`Rolar ${field.label}`}
                    onClick={() => handleRollField('general', field)}
                  >
                    <Dices size={14} aria-hidden="true" />
                  </button>
                </div>

                <select
                  id={`lp-gen-${field.key}`}
                  className="lifepath-select"
                  value={field.options.includes(currentVal) ? currentVal : ''}
                  onChange={(e) => updateGeneral(field.key, e.target.value)}
                >
                  <option value="">Escolher ou rolar ({field.diceLabel})...</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  className="lifepath-input"
                  aria-label={`Texto personalizado de ${field.label}`}
                  placeholder="Personalizar..."
                  value={currentVal}
                  onChange={(e) => updateGeneral(field.key, e.target.value)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Friends, Enemies & Tragic Love Affairs */}
      <div className="hud-panel form-panel">
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            Amigos, Inimigos &amp; Romances ({value.contacts.length})
          </h2>
          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => addRolledContact('friend')}
            >
              <UserPlus size={14} aria-hidden="true" />
              + Amigo
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => addRolledContact('enemy')}
            >
              <ShieldAlert size={14} aria-hidden="true" />
              + Inimigo
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => addRolledContact('romance')}
            >
              <HeartCrack size={14} aria-hidden="true" />
              + Romance
            </button>
          </div>
        </div>

        {value.contacts.length === 0 ? (
          <p className="compendium-meta">
            Nenhum contato adicionado ainda. Use os botões acima ou clique em{' '}
            <strong>Rolar Lifepath Completo</strong> para gerar aliados, rivais e romances com Role
            e Círculo Social.
          </p>
        ) : (
          <div className="hud-grid">
            {value.contacts.map((contact) => (
              <article key={contact.id} className="hud-card contact-card">
                <div className="hud-card-header">
                  <span className="hud-badge">{CONTACT_KIND_LABELS[contact.kind]}</span>
                  <div className="char-card-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Rolar novamente"
                      aria-label={`Rolar novamente ${CONTACT_KIND_LABELS[contact.kind]}`}
                      onClick={() => {
                        const rerolled = rollContact(contact.kind);
                        updateContact(contact.id, {
                          relationship: rerolled.relationship,
                          role: rerolled.role,
                          circle: rerolled.circle,
                        });
                      }}
                    >
                      <Dices size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Remover contato"
                      aria-label={`Remover ${CONTACT_KIND_LABELS[contact.kind]}`}
                      onClick={() => removeContact(contact.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <label className="form-field">
                  <span>Nome do NPC</span>
                  <input
                    type="text"
                    placeholder="Ex: Viktor, Jackie, Faraday..."
                    value={contact.name}
                    onChange={(e) => updateContact(contact.id, { name: e.target.value })}
                  />
                </label>

                <label className="form-field">
                  <span>Relação / História</span>
                  <input
                    type="text"
                    value={contact.relationship}
                    onChange={(e) => updateContact(contact.id, { relationship: e.target.value })}
                  />
                </label>

                <div className="contact-inline-grid">
                  <label className="form-field">
                    <span>Role</span>
                    <input
                      type="text"
                      value={contact.role}
                      onChange={(e) => updateContact(contact.id, { role: e.target.value })}
                    />
                  </label>
                  <label className="form-field">
                    <span>Círculo</span>
                    <input
                      type="text"
                      value={contact.circle}
                      onChange={(e) => updateContact(contact.id, { circle: e.target.value })}
                    />
                  </label>
                </div>

                <label className="form-field">
                  <span>Notas</span>
                  <input
                    type="text"
                    placeholder="Onde encontrar, dívidas, segredos..."
                    value={contact.notes}
                    onChange={(e) => updateContact(contact.id, { notes: e.target.value })}
                  />
                </label>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Freeform Biography */}
      <div className="hud-panel form-panel">
        <label className="form-field">
          <span>Biografia &amp; Anotações Narrativas</span>
          <textarea
            className="lifepath-textarea"
            rows={4}
            placeholder="Escreva detalhes extras do passado do personagem, cicatrizes, conexões com a crew..."
            value={value.generalNotes}
            onChange={(e) => onChange({ ...value, generalNotes: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

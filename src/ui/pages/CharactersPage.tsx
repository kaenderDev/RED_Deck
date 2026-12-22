import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FolderPlus,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_ROLE_NAMES, type RoleName } from '@db/index';
import { calculateWoundState, SETTING_INFO } from '@rules/index';
import { useDatabase } from '@ui/context/DatabaseContext';
import { downloadCharacterJson } from '@ui/utils/printCharacterPdf';

export function CharactersPage() {
  const { store, ready, error, revision, notifyMutation, exportSqliteFile, importSqliteFile } =
    useDatabase();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newHandle, setNewHandle] = useState('');
  const [newRole, setNewRole] = useState<RoleName>('Solo');
  const [newCampaignId, setNewCampaignId] = useState<string>('');

  const [showFolderForm, setShowFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const campaigns = useMemo(() => {
    void revision;
    return ready ? store.campaigns.list() : [];
  }, [ready, revision, store]);

  const characters = useMemo(() => {
    void revision;
    if (!ready) return [];
    return store.characters.list({
      campaignId: campaignFilter,
      search,
    });
  }, [ready, revision, store, campaignFilter, search]);

  const campaignNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of campaigns) {
      map.set(c.id, c.name);
    }
    return map;
  }, [campaigns]);

  async function handleCreateCharacter(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);
    try {
      const created = await store.characters.create({
        handle: newHandle,
        primaryRole: newRole,
        era: '2070s',
        campaignId: newCampaignId || null,
      });
      setNewHandle('');
      setShowCreateForm(false);
      notifyMutation();
      setFeedback({
        kind: 'info',
        text: `Personagem "${created.handle}" criado.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível criar o personagem.',
      });
    }
  }

  async function handleCreateFolder(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);
    try {
      const created = await store.campaigns.create({
        name: newFolderName,
        era: '2070s',
      });
      setNewFolderName('');
      setShowFolderForm(false);
      setCampaignFilter(created.id);
      notifyMutation();
      setFeedback({ kind: 'info', text: `Pasta "${created.name}" criada.` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível criar a pasta.',
      });
    }
  }

  async function handleDeleteFolder(folderId: string, folderName: string) {
    setFeedback(null);
    await store.campaigns.delete(folderId);
    if (campaignFilter === folderId) {
      setCampaignFilter('all');
    }
    notifyMutation();
    setFeedback({
      kind: 'info',
      text: `Pasta "${folderName}" removida. As fichas foram mantidas.`,
    });
  }

  async function handleDuplicate(id: string) {
    setFeedback(null);
    const copy = await store.characters.duplicate(id);
    notifyMutation();
    setFeedback({ kind: 'info', text: `Cópia "${copy.handle}" criada.` });
  }

  async function handleMove(id: string, targetCampaignId: string) {
    setFeedback(null);
    await store.characters.moveToCampaign(id, targetCampaignId || null);
    notifyMutation();
  }

  async function handleDelete(id: string, handle: string) {
    setFeedback(null);
    await store.characters.delete(id);
    notifyMutation();
    setFeedback({ kind: 'info', text: `Personagem "${handle}" removido.` });
  }

  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback(null);
    try {
      await importSqliteFile(file);
      setFeedback({
        kind: 'info',
        text: `Backup "${file.name}" importado com sucesso.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar o backup.',
      });
    }
  }

  async function handleImportJsonChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback(null);
    try {
      const text = await file.text();
      const targetCampaign =
        campaignFilter !== 'all' && campaignFilter !== 'unassigned' ? campaignFilter : null;
      const imported = await store.characters.importFromJson(text, targetCampaign);
      notifyMutation();
      setFeedback({
        kind: 'info',
        text: `Ficha "${imported.handle}" importada com sucesso a partir de "${file.name}".`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar o arquivo JSON.',
      });
    }
  }

  function handleExportCharacterJson(characterId: string) {
    const full = store.characters.getById(characterId);
    if (!full) return;
    downloadCharacterJson(full);
    setFeedback({ kind: 'info', text: `Ficha "${full.handle}" exportada em JSON.` });
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">{SETTING_INFO.subtitle}</p>
          <h1 className="page-title">Personagens &amp; Fichas</h1>
          <p className="page-subtitle">
            Gerencie seus Edgerunners, organize campanhas em pastas e faça backup dos dados da sua
            mesa.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-secondary"
            disabled={!ready}
            onClick={() => {
              setShowFolderForm((v) => !v);
              setShowCreateForm(false);
            }}
          >
            <FolderPlus size={15} aria-hidden="true" />
            Nova Pasta
          </button>

          <button
            type="button"
            className="btn-primary"
            disabled={!ready}
            onClick={() => {
              setShowCreateForm((v) => !v);
              setShowFolderForm(false);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Novo Personagem
          </button>
        </div>
      </div>

      {(error || feedback) && (
        <div
          className={`hud-banner${error || feedback?.kind === 'error' ? ' is-error' : ''}`}
          role="status"
        >
          <span>{error ?? feedback?.text}</span>
        </div>
      )}

      {showCreateForm && (
        <form className="hud-panel form-panel" onSubmit={handleCreateCharacter}>
          <div className="hud-card-header">
            <h2 className="hud-card-title">Novo Edgerunner</h2>
            <span className="hud-badge">Neuroport Incluso</span>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Handle (Codinome)</span>
              <input
                type="text"
                required
                placeholder="Ex: V, Lucy, David..."
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Role Inicial (Rank 4)</span>
              <select value={newRole} onChange={(e) => setNewRole(e.target.value as RoleName)}>
                {ALL_ROLE_NAMES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Pasta / Campanha</span>
              <select value={newCampaignId} onChange={(e) => setNewCampaignId(e.target.value)}>
                <option value="">Sem pasta</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowCreateForm(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Criar Personagem
            </button>
          </div>
        </form>
      )}

      {showFolderForm && (
        <form className="hud-panel form-panel" onSubmit={handleCreateFolder}>
          <div className="hud-card-header">
            <h2 className="hud-card-title">Nova Pasta / Campanha</h2>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Nome da Pasta</span>
              <input
                type="text"
                required
                placeholder="Ex: Mesa Night City"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowFolderForm(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Criar Pasta
            </button>
          </div>
        </form>
      )}

      <div className="toolbar">
        <label className="search-box">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar personagens"
            placeholder="Buscar por handle ou role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <select
          className="toolbar-select"
          aria-label="Filtrar por pasta"
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
        >
          <option value="all">Todas as pastas</option>
          <option value="unassigned">Sem pasta</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="toolbar-db-actions">
          <button
            type="button"
            className="btn-secondary"
            disabled={!ready}
            onClick={() => jsonInputRef.current?.click()}
            title="Importar ficha individual em JSON"
          >
            <FileJson size={15} aria-hidden="true" />
            Importar JSON
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={handleImportJsonChange}
          />

          <button
            type="button"
            className="btn-secondary"
            disabled={!ready}
            onClick={exportSqliteFile}
            title="Baixar backup completo da mesa (.sqlite)"
          >
            <Download size={15} aria-hidden="true" />
            Exportar Backup
          </button>

          <button
            type="button"
            className="btn-secondary"
            disabled={!ready}
            onClick={() => fileInputRef.current?.click()}
            title="Carregar backup salvo da mesa (.sqlite)"
          >
            <Upload size={15} aria-hidden="true" />
            Importar Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".sqlite,.sqlite3,.db,application/x-sqlite3"
            hidden
            onChange={handleImportChange}
          />
        </div>
      </div>

      {campaigns.length > 0 && (
        <div className="folder-chips" aria-label="Pastas de campanha">
          <button
            type="button"
            className={`folder-chip${campaignFilter === 'all' ? ' active' : ''}`}
            onClick={() => setCampaignFilter('all')}
          >
            Todos
          </button>
          {campaigns.map((c) => (
            <span key={c.id} className={`folder-chip${campaignFilter === c.id ? ' active' : ''}`}>
              <button
                type="button"
                className="folder-chip-label"
                onClick={() => setCampaignFilter(c.id)}
              >
                {c.name}
              </button>
              <button
                type="button"
                className="folder-chip-delete"
                aria-label={`Remover pasta ${c.name}`}
                onClick={() => handleDeleteFolder(c.id, c.name)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {!ready ? (
        <div className="hud-card">
          <p className="hud-card-body">Carregando fichas...</p>
        </div>
      ) : characters.length === 0 ? (
        <div className="hud-card empty-state">
          <Users size={26} aria-hidden="true" />
          <h3>Nenhum Edgerunner Encontrado</h3>
          <p className="hud-card-body">
            Clique em <strong>Novo Personagem</strong> para criar sua primeira ficha ou importe um
            backup da sua mesa.
          </p>
        </div>
      ) : (
        <div className="hud-grid">
          {characters.map((char) => {
            const wound = calculateWoundState({
              currentHp: char.currentHp,
              maxHp: char.maxHp,
            });
            return (
              <article key={char.id} className="hud-card character-card">
                <div className="hud-card-header">
                  <div>
                    <h3 className="hud-card-title">
                      <Link to={`/character/${char.id}`} className="char-title-link">
                        {char.handle}
                      </Link>
                    </h3>
                    <p className="char-role-line">
                      {char.primaryRole} · Rank {char.primaryRoleRank}
                      {char.campaignId && campaignNameMap.has(char.campaignId)
                        ? ` · ${campaignNameMap.get(char.campaignId)}`
                        : ''}
                    </p>
                  </div>
                  <span className="hud-badge">
                    {wound.state === 'uninjured' || wound.state === 'lightly_wounded'
                      ? char.primaryRole
                      : wound.label}
                  </span>
                </div>

                <div className="char-metrics">
                  <div>
                    <span>HP</span>
                    <strong>
                      {char.currentHp}/{char.maxHp}
                    </strong>
                  </div>
                  <div>
                    <span>HUM</span>
                    <strong>{char.currentHumanity}</strong>
                  </div>
                  <div>
                    <span>LUCK</span>
                    <strong>{char.currentLuck}</strong>
                  </div>
                  <div>
                    <span>EB</span>
                    <strong>{char.eurobucks}</strong>
                  </div>
                </div>

                <div className="char-card-footer">
                  <select
                    className="char-folder-select"
                    aria-label={`Pasta de ${char.handle}`}
                    value={char.campaignId ?? ''}
                    onChange={(e) => handleMove(char.id, e.target.value)}
                  >
                    <option value="">Sem pasta</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="char-card-actions">
                    <Link
                      to={`/character/${char.id}`}
                      className="icon-btn"
                      title="Abrir ficha"
                      aria-label={`Abrir ficha de ${char.handle}`}
                    >
                      <ExternalLink size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Exportar ficha em JSON"
                      aria-label={`Exportar JSON de ${char.handle}`}
                      onClick={() => handleExportCharacterJson(char.id)}
                    >
                      <FileJson size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Duplicar personagem"
                      aria-label={`Duplicar ${char.handle}`}
                      onClick={() => handleDuplicate(char.id)}
                    >
                      <Copy size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Excluir personagem"
                      aria-label={`Excluir ${char.handle}`}
                      onClick={() => handleDelete(char.id, char.handle)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

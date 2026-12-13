import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaPhotoFilm, FaCloudArrowUp, FaCopy, FaTrash, FaArrowUpRightFromSquare, FaImage } from 'react-icons/fa6';
import { getSupabase } from '../../lib/supabaseClient';
import { uploadImage } from '../../lib/upload';
import { PageHeader, SearchInput, FilterChips, EmptyState, Skeleton, Callout } from '../components/ui';
import { useConfirm, useToast } from '../components/Feedback';
import { formatDate, normalize } from '../lib/format';

const BUCKET = 'media';
const FOLDERS = [
  { id: 'uploads', label: 'Divers' },
  { id: 'blog', label: 'Blog' },
  { id: 'projects', label: 'Projets' },
  { id: 'services', label: 'Services' },
  { id: 'team', label: 'Équipe' },
  { id: 'testimonials', label: 'Témoignages' },
  { id: 'hero', label: 'Carrousel' },
  { id: 'banners', label: 'Bannières' },
  { id: 'partners', label: 'Partenaires' },
];

function size(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
}

export default function MediaLibrary() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [folder, setFolder] = useState('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const confirm = useConfirm();
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sb = await getSupabase();
      const store = sb.storage.from(BUCKET);
      const results = await Promise.all(
        FOLDERS.map(async (f) => {
          const { data, error: err } = await store.list(f.id, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } });
          if (err) throw err;
          return (data || [])
            .filter((o) => o.id && o.name !== '.emptyFolderPlaceholder')
            .map((o) => {
              const path = `${f.id}/${o.name}`;
              return { ...o, path, folder: f.id, url: store.getPublicUrl(path).data.publicUrl, bytes: o.metadata?.size };
            });
        })
      );
      setFiles(results.flat().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: files.length };
    FOLDERS.forEach((f) => {
      c[f.id] = files.filter((x) => x.folder === f.id).length;
    });
    return c;
  }, [files]);

  const shown = files.filter((f) => (folder === 'all' || f.folder === folder) && (!query || normalize(f.name).includes(normalize(query))));
  const totalSize = files.reduce((s, f) => s + (f.bytes || 0), 0);

  const upload = async (list) => {
    const imgs = [...list].filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return;
    const target = folder === 'all' ? 'uploads' : folder;
    setBusy(imgs.length);
    let ok = 0;
    for (const f of imgs) {
      try {
        if (f.size > 5 * 1024 * 1024) throw new Error(`${f.name} dépasse 5 Mo`);
        await uploadImage(f, target);
        ok += 1;
      } catch (err) {
        toast.error(err.message || 'Envoi impossible');
      }
      setBusy((b) => b - 1);
    }
    if (ok) toast.success(`${ok} image(s) ajoutée(s)`);
    load();
  };

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Lien copié — collez-le dans un champ image ou un article');
    } catch {
      toast.error('Copie impossible');
    }
  };

  const del = async (f) => {
    const ok = await confirm({
      title: 'Supprimer cette image ?',
      message: "Si elle est utilisée sur le site (article, projet…), elle n'y apparaîtra plus.",
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    const sb = await getSupabase();
    const { error: err } = await sb.storage.from(BUCKET).remove([f.path]);
    if (err) toast.error(err.message);
    else {
      setFiles((x) => x.filter((y) => y.path !== f.path));
      toast.success('Image supprimée');
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        icon={FaPhotoFilm}
        title="Médiathèque"
        subtitle={`Toutes les images envoyées depuis l'admin${files.length ? ` · ${files.length} fichier(s), ${size(totalSize)}` : ''}.`}
        actions={
          <button className="btn btn-primary btn-sm" onClick={() => inputRef.current?.click()} disabled={busy > 0}>
            <FaCloudArrowUp size={12} /> {busy ? `Envoi… (${busy})` : 'Ajouter des images'}
          </button>
        }
      />
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files).then(() => (e.target.value = ''))} />

      <div
        className={`adm-dropzone ${dragging ? 'is-drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          upload(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
      >
        <FaCloudArrowUp size={20} />
        <span>
          Glissez vos images ici ou <u>cliquez pour choisir</u> — elles iront dans le dossier « {FOLDERS.find((f) => f.id === (folder === 'all' ? 'uploads' : folder)).label} ». 5 Mo maximum ; préférez le format WebP.
        </span>
      </div>

      <div className="adm-toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Nom de fichier…" />
        <FilterChips value={folder} onChange={setFolder} options={[{ id: 'all', label: 'Tout' }, ...FOLDERS.filter((f) => counts[f.id] || f.id === 'uploads')]} counts={counts} />
      </div>

      {error && <Callout tone="warn" title="Impossible de lire la médiathèque">{error}</Callout>}

      {loading ? (
        <Skeleton rows={6} />
      ) : shown.length === 0 ? (
        <EmptyState icon={FaImage} title="Aucune image ici" text="Les images que vous envoyez (articles, projets, équipe…) apparaissent automatiquement dans la médiathèque." />
      ) : (
        <ul className="adm-media-grid">
          {shown.map((f) => (
            <li key={f.path} className="adm-media">
              <div className="adm-media-thumb">
                <img src={f.url} alt="" loading="lazy" />
                <div className="adm-media-actions">
                  <button className="adm-icon-btn" onClick={() => copy(f.url)} title="Copier le lien">
                    <FaCopy size={12} />
                  </button>
                  <a className="adm-icon-btn" href={f.url} target="_blank" rel="noreferrer" title="Ouvrir">
                    <FaArrowUpRightFromSquare size={11} />
                  </a>
                  <button className="adm-icon-btn danger" onClick={() => del(f)} title="Supprimer">
                    <FaTrash size={11} />
                  </button>
                </div>
              </div>
              <div className="adm-media-meta">
                <strong title={f.name}>{f.name.replace(/-\d{13}(?=\.)/, '')}</strong>
                <span>
                  {FOLDERS.find((x) => x.id === f.folder)?.label} · {size(f.bytes)} · {formatDate(f.created_at, { day: 'numeric', month: 'short' })}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

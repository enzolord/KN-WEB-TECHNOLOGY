import { useState } from 'react';
import { FaBoxArchive, FaDownload, FaFileCsv, FaShieldHalved, FaCircleCheck } from 'react-icons/fa6';
import { PageHeader, Card, Callout } from '../components/ui';
import { useToast } from '../components/Feedback';
import { fetchPaged } from '../lib/queries';
import { downloadFile, toCSV, nf } from '../lib/format';

const TABLES = [
  { id: 'articles', label: 'Articles de blog' },
  { id: 'services', label: 'Services & tarifs' },
  { id: 'projects', label: 'Projets' },
  { id: 'team_members', label: 'Équipe' },
  { id: 'testimonials', label: 'Témoignages' },
  { id: 'faqs', label: 'FAQ' },
  { id: 'partners', label: 'Partenaires' },
  { id: 'hero_images', label: 'Carrousel accueil' },
  { id: 'banners', label: 'Bannières' },
  { id: 'announcements', label: 'Annonces' },
  { id: 'site_settings', label: 'Réglages' },
  { id: 'contact_messages', label: 'Demandes clients' },
  { id: 'newsletter_subscribers', label: 'Abonnés newsletter' },
];

export default function BackupPage() {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const toast = useToast();

  const fullBackup = async () => {
    setBusy(true);
    try {
      const out = { exported_at: new Date().toISOString(), site: 'knwebtechnology.com', tables: {} };
      const counts = {};
      for (const t of TABLES) {
        const { data, error, missing } = await fetchPaged((sb) => sb.from(t.id).select('*'));
        if (error && !missing) throw error;
        out.tables[t.id] = data;
        counts[t.id] = data.length;
      }
      downloadFile(`sauvegarde-knweb-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json');
      setLast(counts);
      toast.success('Sauvegarde téléchargée');
    } catch (err) {
      toast.error(`Sauvegarde impossible : ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const exportOne = async (t) => {
    const { data, error } = await fetchPaged((sb) => sb.from(t.id).select('*'));
    if (error) return toast.error(error.message);
    if (!data.length) return toast.info('Rien à exporter dans cette rubrique');
    const cols = Object.keys(data[0]).map((k) => ({ label: k, key: k }));
    downloadFile(`${t.id}-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(data, cols));
    return undefined;
  };

  return (
    <div className="adm-page">
      <PageHeader icon={FaBoxArchive} title="Sauvegarde & export" subtitle="Gardez une copie de tout le contenu du site sur votre ordinateur." />

      <Card>
        <div className="adm-backup-hero">
          <span className="adm-backup-icon">
            <FaShieldHalved size={22} />
          </span>
          <div>
            <h3>Sauvegarde complète</h3>
            <p>Un fichier JSON avec tous les articles, services, projets, demandes clients, abonnés et réglages. Faites-en une par mois et rangez-la dans un endroit sûr (Google Drive, disque externe).</p>
          </div>
          <button className="btn btn-primary" onClick={fullBackup} disabled={busy}>
            <FaDownload size={13} /> {busy ? 'Préparation…' : 'Télécharger la sauvegarde'}
          </button>
        </div>
        {last && (
          <p className="adm-backup-done">
            <FaCircleCheck size={13} /> Contenu sauvegardé : {Object.entries(last).filter(([, n]) => n).map(([k, n]) => `${nf(n)} ${TABLES.find((t) => t.id === k).label.toLowerCase()}`).join(', ')}.
          </p>
        )}
      </Card>

      <Card title="Exporter une rubrique en CSV (Excel)">
        <div className="adm-export-grid">
          {TABLES.map((t) => (
            <button key={t.id} className="adm-export-btn" onClick={() => exportOne(t)}>
              <FaFileCsv size={14} /> {t.label}
            </button>
          ))}
        </div>
      </Card>

      <Callout title="Les images ne sont pas dans ce fichier">
        La sauvegarde contient les liens des images, pas les images elles-mêmes : elles restent stockées dans Supabase (Storage → media). Le fichier contient aussi les coordonnées de vos clients : ne le partagez pas.
      </Callout>
    </div>
  );
}

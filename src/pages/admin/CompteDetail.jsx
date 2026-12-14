import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, User, Phone, MapPin, Briefcase, Shield, Check,
  CreditCard, TrendingUp, Lock, Trash2, AlertTriangle, Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  useMockStore, changeUserRole, assignCollectorToClient,
  deleteUserAccount,
} from '../../lib/mockStore';
import { formatFCFA, cx } from '../../lib/helpers';
import Header from '../../components/layout/Header';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

const ROLES = [
  { key: 'client', label: 'Client', color: 'primary' },
  { key: 'collecteur', label: 'Collecteur', color: 'success' },
  { key: 'secretaire', label: 'Secrétaire', color: 'warning' },
  { key: 'admin', label: 'Admin', color: 'danger' },
];

export default function CompteDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user: me } = useAuth();
  const store = useMockStore();
  const [toast, setToast] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const account = store.users.find(u => u.id === id);

  if (!account) {
    return (
      <>
        <Header title="Compte" />
        <div className="p-4 max-w-lg mx-auto space-y-4">
          <Link to="/admin/comptes" className="flex items-center gap-2 text-sm text-muted">
            <ArrowLeft size={16} /> Retour
          </Link>
          <div className="card text-center py-8">
            <p className="text-muted mb-4">Utilisateur introuvable.</p>
            <Link to="/admin/comptes" className="btn-primary inline-flex">
              Retour aux comptes
            </Link>
          </div>
        </div>
      </>
    );
  }

  const isSelf = account.id === me.id;
  const collectors = store.users.filter(u => u.role === 'collecteur');
  const myCards = store.cards.filter(c => c.client_id === account.id);
  const myCardIds = myCards.map(c => c.id);
  const totalCollected = store.cardDays
    .filter(d => myCardIds.includes(d.card_id) && d.filled)
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const myCollector = store.users.find(u => u.id === account.collector_id);

  // Dépendances pour le modal de suppression
  const assignedClients = store.users.filter(u => u.collector_id === account.id);
  const cardsAsCollector = store.cards.filter(c => c.collector_id === account.id);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  function handleRoleChange(newRole) {
    if (isSelf && newRole !== 'admin') {
      showToast("⚠️ Vous ne pouvez pas vous retirer vos propres droits admin.");
      return;
    }
    changeUserRole(account.id, newRole);
    showToast(`✅ Rôle changé : ${newRole}`);
  }

  async function handleDelete() {
    if (deleting || isSelf) return;
    setDeleting(true);
    const res = await deleteUserAccount(account.id);
    setDeleting(false);
    if (res?.success) {
      setDeleteOpen(false);
      nav('/admin/comptes');
    } else {
      alert(`Erreur : ${res?.error || 'Suppression impossible.'}`);
    }
  }

  return (
    <>
      <Header title={account.name} />

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%]">
          <div className="rounded-xl bg-secondary-light dark:bg-secondary-dark text-white px-4 py-3 shadow-lg text-sm font-medium">
            {toast}
          </div>
        </div>
      )}

      <div className="p-4 max-w-lg mx-auto lg:max-w-3xl space-y-4">

        <button onClick={() => nav(-1)} className="flex items-center gap-2 text-sm text-muted">
          <ArrowLeft size={16} /> Retour
        </button>

        {/* Carte identité */}
        <div className="card">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-primary-light/15 dark:bg-primary-dark/20 flex items-center justify-center shrink-0">
              <span className="font-heading font-extrabold text-2xl text-primary-light dark:text-primary-dark">
                {account.name?.charAt(0)}
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-heading font-bold text-lg truncate">{account.name}</h2>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <Badge color={ROLES.find(r => r.key === account.role)?.color || 'neutral'}>
                  {ROLES.find(r => r.key === account.role)?.label || account.role}
                </Badge>
                {account.client_number && (
                  <Badge color="neutral" className="font-mono">{account.client_number}</Badge>
                )}
                {account.status === 'en_attente' && <Badge color="warning">En attente</Badge>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <InfoRow icon={Phone} label="Téléphone" value={account.phone} />
            <InfoRow icon={MapPin} label="Ville" value={account.city} />
            <InfoRow icon={MapPin} label="Quartier" value={account.district} />
            <InfoRow icon={Briefcase} label="Profession" value={account.profession || '—'} />
          </div>
        </div>

        {/* Stats (si client) */}
        {account.role === 'client' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="card">
              <CreditCard size={16} className="text-primary-light dark:text-primary-dark mb-2" />
              <p className="text-[10px] text-muted font-semibold uppercase tracking-wide">Cartes</p>
              <p className="font-mono font-extrabold text-xl">{myCards.length}</p>
            </div>
            <div className="card">
              <TrendingUp size={16} className="text-secondary-light dark:text-secondary-dark mb-2" />
              <p className="text-[10px] text-muted font-semibold uppercase tracking-wide">Total cotisé</p>
              <p className="font-mono font-extrabold text-lg truncate">
                {formatFCFA(totalCollected).replace(' FCFA', '')}
              </p>
            </div>
          </div>
        )}

        {/* Assignation collecteur (si client) */}
        {account.role === 'client' && (
          <div className="card">
            <h3 className="font-heading font-bold mb-2">Collecteur assigné</h3>
            <select
              value={account.collector_id || ''}
              onChange={e => {
                assignCollectorToClient(account.id, e.target.value || null);
                showToast('✅ Collecteur mis à jour.');
              }}
              className="input"
            >
              <option value="">— Aucun —</option>
              {collectors.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.city})</option>
              ))}
            </select>
            {myCollector && (
              <p className="text-xs text-muted mt-2 font-mono">{myCollector.phone}</p>
            )}
          </div>
        )}

        {/* Changement de rôle */}
        <div className="card">
          <h3 className="font-heading font-bold mb-1 flex items-center gap-2">
            <Shield size={18} className="text-primary-light dark:text-primary-dark" />
            Rôle de l'utilisateur
          </h3>
          {isSelf && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mb-3 flex items-start gap-1.5">
              <Lock size={12} className="shrink-0 mt-0.5" />
              Vous ne pouvez pas retirer vos propres droits admin.
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            {ROLES.map(r => {
              const isActive = account.role === r.key;
              const disabled = isSelf && r.key !== 'admin';
              return (
                <button
                  key={r.key}
                  disabled={disabled}
                  onClick={() => handleRoleChange(r.key)}
                  className={cx(
                    'p-3 rounded-xl border-2 flex flex-col items-center gap-1 transition min-h-[80px]',
                    isActive
                      ? 'border-primary-light dark:border-primary-dark bg-primary-light/10 dark:bg-primary-dark/20 text-primary-light dark:text-primary-dark'
                      : 'border-outline/40 hover:border-primary-light/40 dark:hover:border-primary-dark/40',
                    disabled && 'opacity-40 cursor-not-allowed'
                  )}
                >
                  {isActive && <Check size={16} />}
                  <span className="text-xs font-semibold">{r.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted mt-3">
            ⚠️ Une fois promu, un utilisateur conserve son numéro client (s'il en a un) mais change d'espace.
          </p>
        </div>

        {/* ZONE DANGEREUSE : Suppression */}
        <div className="card border-2 border-red-500/30">
          <h3 className="font-heading font-bold mb-2 text-red-500 flex items-center gap-2">
            <AlertTriangle size={18} />
            Zone dangereuse
          </h3>
          
          {isSelf ? (
            <p className="text-xs text-muted">
              Vous ne pouvez pas supprimer votre propre compte.
            </p>
          ) : (
            <>
              <p className="text-xs text-muted mb-3">
                La suppression est <b>irréversible</b>. L'utilisateur ne pourra plus se connecter. 
                Les cartes de ses clients et l'historique comptable sont préservés.
              </p>
              <Button
                variant="ghost"
                className="w-full text-red-500 border-red-500/40 hover:bg-red-500/10"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={16} /> Supprimer définitivement ce compte
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Modal de confirmation suppression */}
      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Supprimer le compte"
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Annuler
            </Button>
            <Button
              className="flex-1 bg-red-500 hover:bg-red-600"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? <Loader2 size={16} className="animate-spin" /> : <><Trash2 size={16} /> Supprimer</>}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
            <AlertTriangle size={22} className="text-red-500" />
          </div>
          <div>
            <p className="text-sm">
              Vous êtes sur le point de supprimer le compte de{' '}
              <b className="text-content-light dark:text-content-dark">{account.name}</b>{' '}
              ({ROLES.find(r => r.key === account.role)?.label || account.role}).
            </p>
          </div>
        </div>

        {/* Dépendances */}
        {account.role === 'client' && myCards.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-400 mb-3">
            ⚠️ <b>{myCards.length} carte{myCards.length > 1 ? 's' : ''}</b> seront supprimées définitivement avec leurs jours de cotisation.
          </div>
        )}

        {account.role === 'collecteur' && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-400 mb-3 space-y-1">
            {assignedClients.length > 0 && (
              <p>⚠️ <b>{assignedClients.length} client{assignedClients.length > 1 ? 's' : ''}</b> se retrouveront sans collecteur (à réassigner).</p>
            )}
            {cardsAsCollector.length > 0 && (
              <p>ℹ️ {cardsAsCollector.length} carte{cardsAsCollector.length > 1 ? 's' : ''} seront désassignées (les clients gardent leurs cartes).</p>
            )}
            {assignedClients.length === 0 && cardsAsCollector.length === 0 && (
              <p>✅ Aucune dépendance à nettoyer.</p>
            )}
          </div>
        )}

        {(account.role === 'secretaire' || account.role === 'admin') && (
          <div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 text-xs text-muted mb-3">
            ✅ Aucune dépendance critique. L'historique des validations qu'il/elle a effectuées est conservé.
          </div>
        )}

        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-700 dark:text-red-400">
          <b>Attention :</b> cette action est <b>irréversible</b>. L'utilisateur ne pourra plus se connecter.
          <br />
          <span className="opacity-80">Note : son email reste enregistré dans le système d'authentification Supabase. Pour le libérer complètement, contactez le support Supabase.</span>
        </div>
      </Modal>
    </>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon size={14} className="text-muted mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] text-muted uppercase tracking-wide">{label}</p>
        <p className="font-semibold truncate">{value}</p>
      </div>
    </div>
  );
}
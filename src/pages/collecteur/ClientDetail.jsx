import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Pencil, Phone, MapPin, Briefcase,
  Lock, Check, Plus, AlertCircle, Clock, Loader2, ArrowRight, Sparkles, Archive, CheckCircle2, Truck,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMockStore, fillCardDays, activateCard, markDeliveryPaid, addProfileChangeRequest, addNotification, closeCardMonth, requestCardDeletion, cancelCardDeletion } from '../../lib/mockStore';
import { isCollectorBlocked } from '../../lib/collectorHelpers';
import { formatFCFA, cx, cardStatusLabel, getCardDaysForMonth, isCardFinished } from '../../lib/helpers';
import Header from '../../components/layout/Header';
import Card31 from '../../components/ui/Card31';
import ProgressBar from '../../components/ui/ProgressBar';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ValiderMisesModal from '../../components/collecteur/ValiderMisesModal';
import ActiverCarteModal from '../../components/collecteur/ActiverCarteModal';

export default function ClientDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const store = useMockStore();

  const blockInfo = user
    ? isCollectorBlocked(user.id, store.cards, store.dailyValidations, store.cardDays)
    : { blocked: false };
  const blocked = blockInfo.blocked;

  const client = user
    ? store.users.find(u => u.id === id && u.collector_id === user.id) || null
    : null;

  const [editOpen, setEditOpen] = useState(false);
  const [pendingDays, setPendingDays] = useState({});
  const [validerModal, setValiderModal] = useState(null);
  const [activerModal, setActiverModal] = useState(null);
  const [closeMonthModal, setCloseMonthModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('actives'); // Onglet actif par défaut
  const [livraisonModal, setLivraisonModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null); // { card }
  const [deleteReason, setDeleteReason] = useState('');

  const clientCards = useMemo(
    () => (id ? store.cards.filter(c => c.client_id === id) : []),
    [store.cards, id]
  );

  const activeCards = clientCards.filter(c => !isCardFinished(c, store.cardDays, store.products));
  const finishedCards = clientCards.filter(c => isCardFinished(c, store.cardDays, store.products));
  const displayedCards = tab === 'actives' ? activeCards : finishedCards;

  const pendingRequests = useMemo(
    () => (client
      ? store.profileChangeRequests.filter(
        r => r.client_id === client.id && r.status === 'en_attente'
      )
      : []),
    [client, store.profileChangeRequests]
  );

  // Résumé journalier
  const todaySummary = useMemo(() => {
    if (!client) return { cards: 0, mises: 0, livraisons: 0, total: 0 };

    const todayStr = new Date().toISOString().slice(0, 10);
    const myCardIds = clientCards.map(c => c.id);

    const cardsToday = clientCards.filter(c =>
      c.activated_at && c.activated_at.slice(0, 10) === todayStr && c.card_fee_paid
    );
    const cardsTotal = cardsToday.length * 200;

    const misesToday = store.cardDays.filter(d =>
      myCardIds.includes(d.card_id) &&
      d.filled &&
      d.filled_at &&
      d.filled_at.slice(0, 10) === todayStr
    );
    const misesTotal = misesToday.reduce((sum, d) => sum + (d.amount || 0), 0);

    const livraisonsToday = clientCards.filter(c => {
      if (!c.activated_at || c.activated_at.slice(0, 10) !== todayStr || !c.delivery_fee_paid) return false;
      const p = store.products.find(prod => prod.id === c.product_id);
      return p && (p.product_type === '1_mois' || p.product_type === 'kit');
    });
    const livraisonsTotal = livraisonsToday.length * 1000;

    return {
      cards: cardsTotal,
      mises: misesTotal,
      livraisons: livraisonsTotal,
      total: cardsTotal + misesTotal + livraisonsTotal
    };
  }, [client, clientCards, store.cardDays, store.products]);

  async function confirmLivraison() {
    if (!livraisonModal?.card || loading) return;
    setLoading(true);

    try {
      const card = livraisonModal.card;
      const product = store.products.find(p => p.id === card.product_id);

      const res = await markDeliveryPaid(card.id, user.id);

      if (res?.success) {
        try {
          await addNotification({
            userId: client.id,
            type: 'livraison_payee',
            message: `Frais de livraison (1 000 FCFA) réglés pour votre carte ${product?.name}. La collecte peut commencer !`,
            link: `/client/carte/${card.id}`,
          });
        } catch (notifErr) {
          console.warn('[confirmLivraison] Notification non envoyée:', notifErr);
        }

        showToast(`✅ Livraison réglée. Carte activée !`);
        setLivraisonModal(null);
      } else {
        alert(`Erreur : ${res?.error || 'Impossible d\'enregistrer la livraison.'}`);
      }
    } catch (err) {
      console.error('[confirmLivraison] Exception:', err);
      alert(`Erreur : ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  if (!client) {
    return (
      <>
        <Header title="Client" />
        <div className="p-4 max-w-lg mx-auto space-y-4">
          <Link to="/collecteur" className="flex items-center gap-2 text-sm text-muted">
            <ArrowLeft size={16} /> Retour
          </Link>
          <div className="card text-center py-8">
            <p className="text-muted mb-4">Client introuvable ou non assigné.</p>
            <Link to="/collecteur" className="btn-primary inline-flex">
              Retour à mes clients
            </Link>
          </div>
        </div>
      </>
    );
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function toggleDay(cardId, dayNumber) {
    if (blocked) return;
    setPendingDays(prev => {
      const set = new Set(prev[cardId] || []);
      if (set.has(dayNumber)) set.delete(dayNumber);
      else set.add(dayNumber);
      return { ...prev, [cardId]: set };
    });
  }

  function openValider(card) {
    if (!card) return;
    const count = (pendingDays[card.id] || new Set()).size;
    if (count === 0) return;
    setValiderModal({ card, count });
  }

  async function confirmValider() {
    if (!validerModal?.card || loading) return;
    setLoading(true);
    const { card, count } = validerModal;
    const selectedDays = Array.from(pendingDays[card.id] || []);
    const product = store.products.find(p => p.id === card.product_id);

    await fillCardDays(card.id, card.current_month || 1, selectedDays, user.id);

    await addNotification({
      userId: client.id,
      type: 'mise_confirmee',
      message: `${product?.name} · Votre collecteur ${user.name} a confirmé ${count} mise${count > 1 ? 's' : ''} (${formatFCFA(count * card.locked_price_per_day)}).`,
      link: `/client/carte/${card.id}`,
    });

    setPendingDays(prev => ({ ...prev, [card.id]: new Set() }));
    setValiderModal(null);
    setLoading(false);
    showToast(`✅ ${count} mise${count > 1 ? 's' : ''} validée${count > 1 ? 's' : ''} pour ${client.name}`);
  }

  async function confirmActiver() {
    if (!activerModal?.card || loading) return;
    setLoading(true);
    const card = activerModal.card;
    const product = store.products.find(p => p.id === card.product_id);

    await activateCard(card.id, user.id);

    await addNotification({
      userId: client.id,
      type: 'adhesion_validee',
      message: `Votre adhésion pour ${product?.name} a été validée. Bonne cotisation !`,
      link: `/client/carte/${card.id}`,
    });

    setActiverModal(null);
    setLoading(false);
    showToast('✅ Carte activée. Frais 200 FCFA enregistrés.');
  }

  async function confirmCloseMonth() {
    if (!closeMonthModal || loading) return;
    setLoading(true);
    const { card } = closeMonthModal;
    const product = store.products.find(p => p.id === card.product_id);

    const completed = card.current_month;
    const next = completed + 1;

    const res = await closeCardMonth(card.id, completed, next);

    if (res?.success) {
      await addNotification({
        userId: client.id,
        type: 'mois_termine',
        message: `Félicitations ! Vous avez terminé le mois ${completed} de votre carte ${product?.name}. Le mois ${next} commence.`,
        link: `/client/carte/${card.id}`,
      });
      showToast(`✅ Mois ${completed} terminé. Passage au mois ${next} !`);
      setCloseMonthModal(null);
    }
    setLoading(false);
  }

  async function confirmRequestDeletion() {
    if (!deleteModal?.card || loading) return;
    setLoading(true);
    const card = deleteModal.card;
    const product = store.products.find(p => p.id === card.product_id);

    const res = await requestCardDeletion(card.id, deleteReason.trim() || null);

    if (res?.success) {
      // Notifier les admins
      const admins = store.users.filter(u => u.role === 'admin');
      for (const admin of admins) {
        await addNotification({
          userId: admin.id,
          type: 'card_deletion_request',
          message: `${user.name} demande la suppression de la carte "${product?.name}" de ${client.name}${deleteReason.trim() ? ` — Raison : ${deleteReason.trim()}` : ''}`,
          link: '/admin/demandes',
        });
      }
      showToast("📤 Demande de suppression envoyée à l'admin.");
      setDeleteModal(null);
      setDeleteReason('');
    } else {
      alert(`Erreur : ${res?.error || 'Impossible d\'envoyer la demande.'}`);
    }
    setLoading(false);
  }

  async function handleCancelDeletion(cardId) {
    if (loading) return;
    setLoading(true);
    const res = await cancelCardDeletion(cardId);
    if (res?.success) {
      showToast('✅ Demande annulée. Vous pouvez à nouveau modifier la carte.');
    }
    setLoading(false);
  }

  async function handleSaveProfile() {
    if (loading) return;
    setLoading(true);

    await addProfileChangeRequest({
      collector_id: user.id,
      client_id: client.id,
      field_name: 'profile',
      old_value: null,
      new_value: 'modification',
    });

    const admins = store.users.filter(u => u.role === 'admin');
    for (const admin of admins) {
      await addNotification({
        userId: admin.id,
        type: 'modification_client_demandee',
        message: `${user.name} propose une modification du profil de ${client.name}. En attente d'approbation.`,
        link: '/admin/demandes',
      });
    }

    setEditOpen(false);
    setLoading(false);
    showToast("📤 Modification envoyée pour approbation à l'admin.");
  }

  return (
    <>
      <Header title={client.name} />

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%]">
          <div className="rounded-xl bg-secondary-light dark:bg-secondary-dark text-white px-4 py-3 shadow-lg text-sm font-medium">
            {toast}
          </div>
        </div>
      )}

      <div className="p-4 max-w-lg mx-auto lg:max-w-6xl space-y-4">

        <button onClick={() => nav(-1)} className="flex items-center gap-2 text-sm text-muted">
          <ArrowLeft size={16} /> Retour
        </button>

        {/* Infos client */}
        <div className="card">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h2 className="font-heading font-bold text-lg truncate">{client.name}</h2>
                <Badge color="primary" className="font-mono shrink-0">
                  {client.client_number}
                </Badge>
              </div>
            </div>
            <button
              onClick={() => setEditOpen(true)}
              className="shrink-0 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
              title="Modifier les informations"
            >
              <Pencil size={18} className="text-primary-light dark:text-primary-dark" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <InfoRow icon={Phone} label="Téléphone" value={client.phone} />
            <InfoRow icon={MapPin} label="Ville" value={client.city} />
            <InfoRow icon={MapPin} label="Quartier" value={client.district} />
            <InfoRow icon={Briefcase} label="Profession" value={client.profession || '—'} />
          </div>

          {pendingRequests.length > 0 && (
            <div className="mt-4 pt-4 border-t border-outline/30">
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                <Clock size={14} /> {pendingRequests.length} modification(s) en attente d'approbation
              </p>
            </div>
          )}
        </div>

        {/* Résumé journalier */}
        <div className="rounded-2xl bg-gradient-to-br from-primary-light to-indigo-700 dark:from-primary-dark dark:to-indigo-600 text-white p-5 shadow-lg">
          <p className="text-[10px] font-semibold opacity-80 uppercase tracking-wide">
            Total général encaissé aujourd'hui
          </p>
          <p className="font-mono font-extrabold text-3xl mt-1">
            {formatFCFA(todaySummary.total)}
          </p>
          <div className="mt-3 pt-3 border-t border-white/20 grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="opacity-70">Cartes</p>
              <p className="font-mono font-semibold">{formatFCFA(todaySummary.cards)}</p>
            </div>
            <div>
              <p className="opacity-70">Mises</p>
              <p className="font-mono font-semibold">{formatFCFA(todaySummary.mises)}</p>
            </div>
            <div>
              <p className="opacity-70">Livraisons</p>
              <p className="font-mono font-semibold">{formatFCFA(todaySummary.livraisons)}</p>
            </div>
          </div>
        </div>

        {/* En-tête liste cartes + bouton nouvelle */}
        <div className="flex items-center justify-between mt-2">
          <h3 className="font-heading font-bold text-lg">
            Ses cartes <span className="text-muted font-normal text-sm">({clientCards.length})</span>
          </h3>
          <Link
            to={`/collecteur/nouvelle-carte/${client.id}`}
            className={cx(
              'text-sm font-semibold flex items-center gap-1 text-primary-light dark:text-primary-dark px-3 py-2 rounded-lg hover:bg-primary-light/10 dark:hover:bg-primary-dark/10 min-h-[40px]',
              blocked && 'opacity-50 pointer-events-none'
            )}
          >
            <Plus size={16} /> Nouvelle carte
          </Link>
        </div>

        {/* Onglets Actives / Terminées */}
        <div className="flex gap-1 p-1 bg-black/5 dark:bg-white/10 rounded-xl">
          <button
            onClick={() => setTab('actives')}
            className={cx(
              'flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition min-h-[44px]',
              tab === 'actives'
                ? 'bg-white dark:bg-card-dark text-content-light dark:text-content-dark shadow-sm'
                : 'text-muted hover:text-content-light dark:hover:text-content-dark'
            )}
          >
            Actives ({activeCards.length})
          </button>
          <button
            onClick={() => setTab('terminees')}
            className={cx(
              'flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition min-h-[44px] flex items-center justify-center gap-1.5',
              tab === 'terminees'
                ? 'bg-white dark:bg-card-dark text-content-light dark:text-content-dark shadow-sm'
                : 'text-muted hover:text-content-light dark:hover:text-content-dark'
            )}
          >
            <Archive size={14} />
            Terminées ({finishedCards.length})
          </button>
        </div>

        {displayedCards.length === 0 && (
          <div className="card text-center py-8">
            <p className="text-muted text-sm mb-3">
              {tab === 'actives' ? "Aucune carte active pour ce client." : "Aucune carte terminée."}
            </p>
            {tab === 'actives' && (
              <Link
                to={`/collecteur/nouvelle-carte/${client.id}`}
                className={cx('btn-primary inline-flex', blocked && 'opacity-50 pointer-events-none')}
              >
                <Plus size={16} /> Ouvrir une carte
              </Link>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedCards.map(card => (
            <EditableCard
              key={card.id}
              card={card}
              allDays={store.cardDays}
              blocked={blocked}
              pending={pendingDays[card.id] || new Set()}
              onToggle={day => toggleDay(card.id, day)}
              onValider={() => openValider(card)}
              onActiver={() => setActiverModal({ card })}
              onCloseMonth={() => setCloseMonthModal({ card })}
              onDeliver={() => setLivraisonModal({ card })}
              onRequestDelete={() => setDeleteModal({ card })}   // <-- NOUVEAU
              onCancelDelete={() => handleCancelDeletion(card.id)}  // <-- NOUVEAU
              isArchived={tab === 'terminees'}
            />
          ))}
        </div>
      </div>

      <EditClientModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        client={client}
        loading={loading}
        onSave={handleSaveProfile}
      />

      {validerModal && validerModal.card && (
        <ValiderMisesModal
          open
          onClose={() => setValiderModal(null)}
          onConfirm={confirmValider}
          client={client}
          product={store.products.find(p => p.id === validerModal.card.product_id)}
          count={validerModal.count}
          pricePerDay={validerModal.card.locked_price_per_day}
          loading={loading}
        />
      )}

      {activerModal && activerModal.card && (
        <ActiverCarteModal
          open
          onClose={() => setActiverModal(null)}
          onConfirm={confirmActiver}
          client={client}
          loading={loading}
        />
      )}

      <Modal
        open={!!closeMonthModal}
        onClose={() => !loading && setCloseMonthModal(null)}
        title="Clôturer le mois"
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setCloseMonthModal(null)} disabled={loading}>
              Annuler
            </Button>
            <Button className="flex-1" onClick={confirmCloseMonth} disabled={loading}>
              {loading ? <Loader2 size={16} className="animate-spin" /> : <><Check size={16} /> Confirmer</>}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-primary-light/15 dark:bg-primary-dark/20 flex items-center justify-center shrink-0">
            <Sparkles size={22} className="text-primary-light dark:text-primary-dark" />
          </div>
          <p className="text-sm">
            Félicitations, les 31 jours du mois <b>{closeMonthModal?.card?.current_month}</b> sont validés !<br />
            Voulez-vous passer au mois <b>{(closeMonthModal?.card?.current_month || 0) + 1}</b> ?
          </p>
        </div>
        <p className="text-xs text-muted">
          Le mois prochain commencera avec une grille de 31 jours vide. Le client en sera notifié.
        </p>
      </Modal>
      {/* Modal Livraison 1000F */}
      <Modal
        open={!!livraisonModal}
        onClose={() => !loading && setLivraisonModal(null)}
        title="Frais de livraison"
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => setLivraisonModal(null)} disabled={loading}>
              Annuler
            </Button>
            <Button className="flex-1 bg-secondary-light hover:bg-secondary-light/90 dark:bg-secondary-dark" onClick={confirmLivraison} disabled={loading}>
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'Confirmer'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center gap-3 mb-4">
          <div className="w-16 h-16 rounded-full bg-primary-light/10 dark:bg-primary-dark/15 flex items-center justify-center">
            <Truck size={28} className="text-primary-light dark:text-primary-dark" />
          </div>
          <p className="text-sm">
            Confirmez-vous que le client <b>{client.name}</b> a bien payé les frais de livraison de <span className="font-mono font-bold">1 000 FCFA</span> ?
          </p>
        </div>
        <p className="text-xs text-muted text-center">
          La carte sera immédiatement activée pour la collecte.
        </p>
      </Modal>

      <Modal
        open={!!deleteModal}
        onClose={() => { if (!loading) { setDeleteModal(null); setDeleteReason(''); } }}
        title="Demander la suppression"
        footer={
          <>
            <Button variant="ghost" className="flex-1" onClick={() => { setDeleteModal(null); setDeleteReason(''); }} disabled={loading}>
              Annuler
            </Button>
            <Button className="flex-1 bg-red-500 hover:bg-red-600" onClick={confirmRequestDeletion} disabled={loading}>
              {loading ? <Loader2 size={16} className="animate-spin" /> : <><Trash2 size={16} /> Envoyer la demande</>}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
            <Trash2 size={22} className="text-red-500" />
          </div>
          <div>
            <p className="text-sm">
              Vous demandez la suppression de la carte{' '}
              <b>{deleteModal?.card?.quantity > 1 ? `${deleteModal.card.quantity}x ` : ''}{store.products.find(p => p.id === deleteModal?.card?.product_id)?.name}</b>
              {' '}pour <b>{client.name}</b>.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-400 mb-4">
          ⚠️ Tant que l'admin n'aura pas approuvé, <b>aucune mise ne pourra être modifiée</b> sur cette carte. Vous pourrez annuler la demande à tout moment.
        </div>

        <label className="text-xs font-semibold text-muted">Raison (facultatif)</label>
        <textarea
          className="input mt-1 min-h-[80px] resize-none text-sm"
          value={deleteReason}
          onChange={e => setDeleteReason(e.target.value)}
          placeholder="Ex : Doublon créé par erreur…"
        />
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

function EditableCard({ card, allDays, blocked, pending, onToggle, onValider, onActiver, onCloseMonth, onDeliver, onRequestDelete, onCancelDelete, isArchived }) {
  const store = useMockStore();
  const prod = store.products.find(p => p.id === card.product_id);
  const isYear = prod?.product_type === '1_an';
  const deletionPending = !!card.deletion_requested;
  const currentMonth = card.current_month || 1;
  const totalMonths = card.total_months || 12;
  const isLastMonth = currentMonth === totalMonths;

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const isPastMonth = isYear && selectedMonth < currentMonth;
  const isFutureMonth = isYear && selectedMonth > currentMonth;
  const isCurrentMonth = !isYear || selectedMonth === currentMonth;

  const days = getCardDaysForMonth(card, allDays, selectedMonth, isYear);
  const pendingCount = isCurrentMonth ? pending.size : 0;
  const filledCount = days.filter(d => d.filled).length;
  const finalCount = filledCount + pendingCount;
  const percent = Math.round((finalCount / days.length) * 100);

  const isMonthComplete = isYear && isCurrentMonth && filledCount === 31 && pendingCount === 0;
  const isYearComplete = isMonthComplete && isLastMonth;

  if (card.status === 'en_attente') {
    return (
      <div className="card flex flex-col gap-3 border-2 border-amber-500/30">
        <div className="flex items-start justify-between gap-2">
          <Badge color="warning">En attente {isYear ? "d'activation" : 'de livraison'}</Badge>
          {deletionPending && <Badge color="danger">Suppression demandée</Badge>}
        </div>
        <div>
          <h4 className="font-heading font-bold truncate min-w-0">
            {card.quantity > 1 ? `${card.quantity}x ` : ''}{prod?.name}
          </h4>
          <p className="text-xs text-muted mt-0.5">
            Mise : <span className="font-mono">{formatFCFA(card.locked_price_per_day)}</span> / jour
          </p>
        </div>

        {deletionPending ? (
          <>
            <div className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
              Demande de suppression en attente. Vous pouvez l'annuler si nécessaire.
            </div>
            <Button variant="ghost" className="w-full text-sm" onClick={onCancelDelete} disabled={blocked}>
              Annuler la demande de suppression
            </Button>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 text-xs text-muted">
              {isYear
                ? "Le client n'a pas encore payé les frais de carte (200 FCFA)."
                : "En attente des frais de livraison (1 000 FCFA) pour activer la collecte."}
            </div>
            {isYear ? (
              <Button className="w-full" disabled={blocked || isArchived} onClick={onActiver}>
                <Check size={16} /> Activer la carte (200F)
              </Button>
            ) : (
              <Button className="w-full" disabled={blocked || isArchived} onClick={onDeliver}>
                <Truck size={16} /> Livraison réglée (1 000F)
              </Button>
            )}
            <button
              onClick={onRequestDelete}
              disabled={blocked || isArchived}
              className="text-xs font-semibold text-red-500 text-center py-2 hover:bg-red-500/10 rounded-lg transition"
            >
              <Trash2 size={12} className="inline mr-1" /> Demander la suppression
            </button>
          </>
        )}
      </div>
    );
  }
  // Si la carte est archivée, on force le mode "Terminé"
  const isTermine = card.status === 'termine' || isYearComplete || isArchived;

  return (
    <div className={cx('card max-sm:w-[95vw] max-sm:justify-center flex flex-col gap-3', isTermine && 'opacity-90')}>
      <div className="flex items-start justify-between gap-2">
        <Badge color={isTermine ? 'success' : 'success'}>
          {isArchived || card.status === 'termine' ? 'Carte terminée' : (isYearComplete ? 'Carte terminée' : cardStatusLabel(card.status))}
        </Badge>
        {deletionPending && !isArchived && (
          <Badge color="danger">Suppression demandée</Badge>
        )}
        <span className="text-[10px] text-muted font-mono">
          {finalCount}/{days.length}
        </span>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-heading font-bold truncate min-w-0">
            {card.quantity > 1 ? `${card.quantity}x ` : ''}{prod?.name}
          </h4>
          {isYear && (
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="shrink-0 text-xs font-semibold pl-2 pr-1 py-1 rounded-lg border border-outline bg-card-light dark:bg-card-dark focus:outline-none focus:ring-2 focus:ring-primary-light dark:focus:ring-primary-dark cursor-pointer"
            >
              {Array.from({ length: totalMonths }, (_, i) => i + 1).map(m => {
                const done = m <= (card.months_completed || 0);
                const isCurr = m === currentMonth;
                const suffix = done ? ' ✓' : isCurr ? ' ●' : ' 🔒';
                return <option key={m} value={m}>Mois {m}{suffix}</option>;
              })}
            </select>
          )}
        </div>
        <p className="text-xs text-muted mt-0.5">
          <span className="font-mono">{formatFCFA(card.locked_price_per_day)}</span> / jour
        </p>
      </div>

      <Card31
        days={days}
        readOnly={blocked || isTermine || isMonthComplete || !isCurrentMonth || deletionPending}
        compact
        pendingDays={isCurrentMonth && !isArchived && !deletionPending ? pending : null}
        onToggle={blocked || isTermine || isMonthComplete || !isCurrentMonth || deletionPending ? null : onToggle}
      />

      {!blocked && !isTermine && !isMonthComplete && isCurrentMonth && (
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[10px] text-muted mt-1 px-1">
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            Sélection
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span>
            Validé (en attente)
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-primary-light dark:bg-primary-dark"></span>
            Validé (secrétaire)
          </div>
        </div>
      )}

      {pendingCount > 0 && !isArchived && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium">
          <AlertCircle size={12} /> {pendingCount} jour(s) en attente de validation
        </p>
      )}

      <ProgressBar value={percent} />

      {/* Boutons d'action */}
      {/* Boutons d'action */}
      {isArchived ? (
        <div className="text-xs text-center text-secondary-light dark:text-secondary-dark font-semibold py-2 bg-secondary-light/10 dark:bg-secondary-dark/10 rounded-lg flex items-center justify-center gap-1.5">
          <CheckCircle2 size={14} /> Carte terminée et archivée
        </div>
      ) : deletionPending ? (
        <div className="space-y-2">
          <div className="text-xs text-center text-amber-600 dark:text-amber-400 font-medium py-2 bg-amber-500/10 rounded-lg">
            ⏳ Suppression en attente de validation admin
          </div>
          <Button
            variant="ghost"
            className="w-full text-sm"
            onClick={onCancelDelete}
            disabled={blocked}
          >
            Annuler la demande
          </Button>
        </div>
      ) : isCurrentMonth ? (
        isMonthComplete ? (
          <>
            <Button
              className="w-full text-sm bg-secondary-light dark:bg-secondary-dark hover:bg-secondary-light/90"
              onClick={onCloseMonth}
              disabled={blocked || isYearComplete}
            >
              {isYearComplete ? 'Carte terminée' : (
                <><ArrowRight size={16} /> Clôturer et passer au mois {currentMonth + 1}</>
              )}
            </Button>
            <button
              onClick={onRequestDelete}
              disabled={blocked}
              className="w-full text-xs font-semibold text-red-500 py-2 hover:bg-red-500/10 rounded-lg transition"
            >
              <Trash2 size={12} className="inline mr-1" /> Demander la suppression
            </button>
          </>
        ) : (
          <>
            <Button
              className="w-full text-sm"
              disabled={blocked || pendingCount === 0}
              onClick={onValider}
            >
              <Check size={16} /> Valider les mises {pendingCount > 0 && `(${pendingCount})`}
            </Button>
            <button
              onClick={onRequestDelete}
              disabled={blocked}
              className="w-full text-xs font-semibold text-red-500 py-2 hover:bg-red-500/10 rounded-lg transition"
            >
              <Trash2 size={12} className="inline mr-1" /> Demander la suppression
            </button>
          </>
        )
      ) : (
        <div className="text-xs text-center text-muted italic py-2 bg-black/5 dark:bg-white/5 rounded-lg">
          {isPastMonth ? "Mois terminé" : "Mois futur"}
        </div>
      )}
    </div>
  );
}

function EditClientModal({ open, onClose, client, onSave, loading }) {
  const [form, setForm] = useState({
    firstname: (client?.name || '').split(' ')[0] || '',
    lastname: (client?.name || '').split(' ').slice(1).join(' ') || '',
    phone: client?.phone || '',
    city: client?.city || '',
    district: client?.district || '',
    profession: client?.profession || '',
  });
  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Modifier les informations"
      footer={
        <>
          <Button variant="ghost" className="flex-1" onClick={onClose} disabled={loading}>Annuler</Button>
          <Button className="flex-1" onClick={onSave} disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : 'Envoyer pour approbation'}
          </Button>
        </>
      }
    >
      <p className="text-xs text-muted mb-4">
        Toute modification sera <b>envoyée à l'administrateur</b> pour approbation.
      </p>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-muted">Prénom</label>
            <input className="input mt-1" value={form.firstname} onChange={e => set('firstname', e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted">Nom</label>
            <input className="input mt-1" value={form.lastname} onChange={e => set('lastname', e.target.value)} />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-muted">Téléphone</label>
          <input className="input mt-1" value={form.phone} onChange={e => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted">Ville</label>
          <input className="input mt-1" value={form.city} onChange={e => set('city', e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted">Quartier</label>
          <input className="input mt-1" value={form.district} onChange={e => set('district', e.target.value)} />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted">Profession</label>
          <input className="input mt-1" value={form.profession} onChange={e => set('profession', e.target.value)} />
        </div>
      </div>

      <div className="mt-4 p-3 rounded-xl bg-amber-500/10 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
        <Lock size={14} className="shrink-0 mt-0.5" />
        Le mot de passe du client ne peut pas être modifié.
      </div>
    </Modal>
  );
}
import { useState, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, ShoppingCart, CreditCard, CheckCircle2, AlertTriangle,
  Minus, Plus, Search, Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMockStore, addCard, addNotification } from '../../lib/mockStore';
import { formatFCFA, productTypeLabel, cx, isBlockingCard  } from '../../lib/helpers';
import Header from '../../components/layout/Header';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ProductImage from '../../components/ui/ProductImage';

export default function NouvelleCarte() {
  const { clientId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const store = useMockStore();

  const [picked, setPicked] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [filtre, setFiltre] = useState('tous');

  const client = useMemo(() => {
    if (!user || !clientId) return null;
    return store.users.find(u => u.id === clientId && u.collector_id === user.id) || null;
  }, [user, clientId, store.users]);

  const produits = useMemo(() => {
    return store.products.filter(p => {
      if (!p.is_active) return false;
      if (filtre !== 'tous' && p.product_type !== filtre) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q);
      }
      return true;
    });
  }, [store.products, filtre, query]);

  // ---- Session expirée ----
  if (!user) {
    return (
      <>
        <Header title="Nouvelle carte" />
        <div className="p-4 max-w-lg mx-auto">
          <div className="card text-center py-8">
            <AlertTriangle size={32} className="mx-auto mb-3 text-amber-500" />
            <p className="text-muted mb-4">Session expirée.</p>
            <Button onClick={() => nav('/connexion')}>Se reconnecter</Button>
          </div>
        </div>
      </>
    );
  }

  // ---- Client introuvable ----
  if (!client) {
    return (
      <>
        <Header title="Nouvelle carte" />
        <div className="p-4 max-w-lg mx-auto space-y-4">
          <Link to="/collecteur" className="flex items-center gap-2 text-sm text-muted">
            <ArrowLeft size={16} /> Retour
          </Link>
          <div className="card text-center py-8">
            <p className="text-muted mb-4">Client introuvable.</p>
            <Button onClick={() => nav('/collecteur')}>Retour à mes clients</Button>
          </div>
        </div>
      </>
    );
  }

  // ---- Écran succès ----
  if (success) {
    return (
      <>
        <Header title="Carte créée" />
        <div className="p-6 max-w-lg mx-auto text-center">
          <div className="w-20 h-20 rounded-full bg-secondary-light/15 dark:bg-secondary-dark/20 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={44} className="text-secondary-light dark:text-secondary-dark" />
          </div>
          <h1 className="text-2xl font-heading font-extrabold mb-3">Carte créée !</h1>
          <p className="text-muted mb-2">
            Produit : <b className="text-content-light dark:text-content-dark">{success.productName}</b>
          </p>
          <p className="text-muted mb-8 text-sm">
            Statut : <b className="text-amber-600 dark:text-amber-400">
              En attente de {success.productType === '1_an' ? "l'activation (200 FCFA)" : 'la livraison (1 000 FCFA)'}
            </b>.
          </p>
          <div className="space-y-2">
            <Button className="w-full" onClick={() => nav(`/collecteur/client/${client.id}`)}>
              Retour au client
            </Button>
          </div>
        </div>
      </>
    );
  }

  // ---- Action ----
  function handlePick(produit) {
    if (!produit) return;

    // Vérifier si le client a déjà une carte active/en_attente pour ce produit
    const existing = store.cards.find(
      c => c.client_id === client.id
        && c.product_id === produit.id
        && isBlockingCard(c, store.cardDays, store.products)
    );

    if (existing) {
      alert(`${client.name} a déjà une carte en cours pour "${produit.name}". Terminez-la avant d'en créer une nouvelle.`);
      return;
    }

    setPicked(produit);
    setQuantity(1);
  }
  // ⚠️ UNE SEULE fonction confirm() — supprime tout doublon dans le fichier
  async function confirm() {
    if (!picked || loading) return;
    setLoading(true);

    const newCard = await addCard({
      clientId: client.id,
      product: picked,
      collectorId: user.id,
      quantity: quantity, // <-- bien transmis
      lockedPricePerDay: picked.price_per_day,
    });

    if (!newCard) {
      setLoading(false);
      alert("Erreur lors de la création de la carte. Regarde la console.");
      return;
    }

    const qtyLabel = quantity > 1 ? `${quantity}x ` : '';
    const isYear = picked.product_type === '1_an';

    await addNotification({
      userId: client.id,
      type: 'carte_creee',
      message: `Votre collecteur ${user.name} a ouvert une carte ${qtyLabel}${picked.name}. En attente de ${isYear ? "l'activation (200 FCFA)" : 'la livraison (1 000 FCFA)'}.`,
      link: `/client/carte/${newCard.id}`,
    });

    setLoading(false);
    setPicked(null);
    setSuccess({
      productName: `${qtyLabel}${picked.name}`,
      cardId: newCard.id,
      productType: picked.product_type,
    });
  }

  // ---- Rendu principal ----
  return (
    <>
      <Header title="Ouvrir une carte" />
      <div className="p-4 max-w-lg mx-auto lg:max-w-6xl space-y-4">

        <Link to={`/collecteur/client/${client.id}`} className="flex items-center gap-2 text-sm text-muted">
          <ArrowLeft size={16} /> Retour
        </Link>

        <div className="card">
          <p className="text-xs text-muted uppercase tracking-wide mb-1">Ouvrir une carte pour</p>
          <p className="font-heading font-bold text-lg">{client.name}</p>
          <p className="text-xs text-muted font-mono">{client.client_number}</p>
        </div>

        {/* Recherche */}
        <div className="relative mt-4">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input
            className="input pl-11"
            placeholder="Rechercher un produit…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        {/* Filtres */}
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
          {[
            { key: 'tous', label: 'Tous' },
            { key: '1_mois', label: '1 mois' },
            { key: '1_an', label: '1 an' },
            { key: 'kit', label: 'Kit' },
          ].map(f => (
            <button
              key={f.key}
              onClick={() => setFiltre(f.key)}
              className={cx(
                'shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition min-h-[40px]',
                filtre === f.key
                  ? 'bg-primary-light dark:bg-primary-dark text-white'
                  : 'bg-black/5 dark:bg-white/10 text-muted'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {produits.length === 0 && (
          <div className="card text-center py-8">
            <p className="text-muted text-sm">Aucun produit disponible.</p>
          </div>
        )}

        {/* Grille produits */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {produits.map(p => {
            const isKit = p.product_type === 'kit';
            return (
              <div key={p.id} className="card max-sm:w-[95vw] max-sm:justify-center flex flex-col gap-3">
                <ProductImage product={p} />

                <div>
                  <Badge color="primary">{productTypeLabel(p.product_type)}</Badge>
                </div>

                <div>
                  <h3 className="font-heading font-bold truncate min-w-0">{p.name}</h3>
                  <p className="text-xs text-muted line-clamp-2 mt-1">{p.description}</p>
                </div>

                {!isKit && (
                  <p className="font-mono font-bold text-lg">
                    {formatFCFA(p.price_per_day)}
                    <span className="text-xs text-muted font-body"> / jour</span>
                  </p>
                )}

                <div className="text-xs space-y-1 pt-2 border-t border-outline/30">
                  {(p.product_type === '1_an') && (
                  <div className="flex justify-between">
                    <span className="text-muted">Frais de carte</span>
                    <span className="font-mono font-semibold">200 FCFA</span>
                  </div>
                  )}
                  {(p.product_type === '1_mois' || isKit) && (
                    <div className="flex justify-between">
                      <span className="text-muted">Frais de livraison</span>
                      <span className="font-mono font-semibold">1 000 FCFA</span>
                    </div>
                  )}
                </div>

                <Button className="w-full mt-auto" onClick={() => handlePick(p)}>
                  <ShoppingCart size={16} /> Ouvrir la carte
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal confirmation */}
      {picked && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="bg-card-light dark:bg-card-dark w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-primary-light/10 dark:bg-primary-dark/15 flex items-center justify-center shrink-0">
                <CreditCard size={22} className="text-primary-light dark:text-primary-dark" />
              </div>
              <div>
                <p className="text-xs text-muted uppercase tracking-wide">Confirmer</p>
                <p className="font-semibold text-sm">
                  Ouvrir {picked.name} pour {client.name} ?
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-primary-light/10 dark:bg-primary-dark/15 p-3 space-y-1.5 text-sm mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-muted">Quantité</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    className="p-1 rounded bg-white/50 dark:bg-black/20"
                    disabled={loading}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="font-mono font-bold w-6 text-center">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(q => q + 1)}
                    className="p-1 rounded bg-white/50 dark:bg-black/20"
                    disabled={loading}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              <div className="flex justify-between pt-2 border-t border-primary-light/20 dark:border-primary-dark/20">
                <span className="font-semibold">Nouveau prix/jour</span>
                <span className="font-mono font-bold text-primary-light dark:text-primary-dark">
                  {formatFCFA(picked.price_per_day * quantity)}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted mb-5">
              {picked.product_type === '1_an'
                ? "La carte sera créée en attente d'activation. Vous devrez confirmer l'encaissement des frais de carte (200 FCFA)."
                : "La carte sera créée en attente de livraison. Vous devrez confirmer l'encaissement des frais de livraison (1 000 FCFA)."}
            </p>

            <div className="flex gap-3">
              <Button variant="ghost" className="flex-1" onClick={() => setPicked(null)} disabled={loading}>
                Annuler
              </Button>
              <Button className="flex-1" onClick={confirm} disabled={loading}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Confirmer'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
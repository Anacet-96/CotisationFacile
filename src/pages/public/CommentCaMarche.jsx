import { ArrowLeft, Info, ShoppingBag, Calendar, Truck, CreditCard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function CommentCaMarche() {
  const nav = useNavigate();

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <header className="sticky top-0 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur border-b border-outline/40">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => nav(-1)} className="p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
            <ArrowLeft size={22} />
          </button>
          <h1 className="font-heading font-bold text-lg">Comment ça marche</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto p-4 space-y-4">
        
        {/* Produits 1 mois & Kit */}
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-primary-light/10 dark:bg-primary-dark/20 flex items-center justify-center">
              <ShoppingBag size={20} className="text-primary-light dark:text-primary-dark" />
            </div>
            <h2 className="font-heading font-bold">Produits 1 mois & Kit</h2>
          </div>
          <p className="text-sm text-muted mb-3">
            Vous recevez le produit <b>immédiatement</b> et vous payez votre cotisation sur 31 jours.
          </p>
          <div className="bg-amber-500/10 p-3 rounded-lg text-xs text-amber-800 dark:text-amber-300">
            ⚠️ Le collecteur doit d'abord encaisser <b>1 000 FCFA de frais de livraison</b>. Une fois payés, votre carte est activée et vous pouvez commencer à cotiser.
          </div>
        </div>

        {/* Produits 1 an */}
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-primary-light/10 dark:bg-primary-dark/20 flex items-center justify-center">
              <Calendar size={20} className="text-primary-light dark:text-primary-dark" />
            </div>
            <h2 className="font-heading font-bold">Produits 1 an</h2>
          </div>
          <p className="text-sm text-muted mb-3">
            Vous payez toute la cotisation sur <b>12 mois</b> avant de recevoir votre produit.
          </p>
          <div className="bg-primary-light/10 dark:bg-primary-dark/10 p-3 rounded-lg text-xs">
            ℹ️ Avant de commencer, vous devez régler <b>200 FCFA de frais de dossier</b> au collecteur pour activer la carte.
          </div>
        </div>

        {/* Frais */}
        <div className="card border-2 border-primary-light/30 dark:border-primary-dark/30">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-primary-light/10 dark:bg-primary-dark/20 flex items-center justify-center">
              <CreditCard size={20} className="text-primary-light dark:text-primary-dark" />
            </div>
            <h2 className="font-heading font-bold">Récapitulatif des frais</h2>
          </div>
          <ul className="text-sm space-y-3">
            <li className="flex flex-col gap-1 border-b border-outline/30 pb-2">
              <div className="flex justify-between font-semibold">
                <span>Produit 1 an</span>
                <span className="font-mono text-primary-light dark:text-primary-dark">200 FCFA</span>
              </div>
              <span className="text-xs text-muted">Frais d'activation (payés une fois avant le début).</span>
            </li>
            <li className="flex flex-col gap-1">
              <div className="flex justify-between font-semibold">
                <span>Produit 1 mois / Kit</span>
                <span className="font-mono text-primary-light dark:text-primary-dark">1 000 FCFA</span>
              </div>
              <span className="text-xs text-muted">Frais de livraison (payés une fois avant le début).</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
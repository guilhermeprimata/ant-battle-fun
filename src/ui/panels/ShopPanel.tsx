import { buyShopOffer, canRefreshShop, getDailyShop, refreshDailyShop, SHOP_REFRESH_COST, type ShopOffer } from '../../core/shop/shop';
import type { Simulation } from '../../core/sim/simulation';
import { SKIN_MAP } from '../../data/skins';
import { t } from '../../i18n';
import { Button, Panel } from '../components/Primitives';
import { skinDisplayName } from './QueensPanel';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ShopPanel({ sim, onMutate }: { sim: Simulation; onMutate: () => void }) {
  const s = sim.state;
  const today = todayKey();
  const offers = getDailyShop(s, today);
  const refreshOk = canRefreshShop(s, today);

  const offerTitle = (o: ShopOffer): string => {
    if (o.kind === 'skin') {
      const sk = SKIN_MAP[o.targetId];
      return sk ? skinDisplayName(sk) : o.targetId;
    }
    if (o.kind === 'queen') return t(`queen.${o.targetId}.name`);
    return t(`shop.${o.targetId}`);
  };

  const offerSub = (o: ShopOffer): string => {
    if (o.kind === 'skin') {
      const sk = SKIN_MAP[o.targetId];
      return sk ? t(`rarity.${sk.rarity}`) : '';
    }
    if (o.kind === 'queen') return t(`queen.${o.targetId}.aura`);
    return '';
  };

  return (
    <div data-testid="shop-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <Panel title={t('shop.title')}>
        <div class="abf-row">
          <span>💎 <b>{s.gems}</b></span>
          <Button size="sm" disabled={!refreshOk} onClick={() => { refreshDailyShop(s, today); onMutate(); }}>
            {s.shopDay === today && s.shopRefreshes >= 1 ? t('shop.refreshed') : t('shop.refresh', { cost: SHOP_REFRESH_COST })}
          </Button>
        </div>
      </Panel>

      {offers.map((o) => {
        const can = !o.owned && s.gems >= o.price;
        return (
          <div key={o.id} class="abf-panel" style={{ gap: '4px' }}>
            <div class="abf-row">
              <div>
                <strong style={{ fontSize: '0.9em' }}>{offerTitle(o)}</strong>
                {offerSub(o) && <div class="abf-muted">{offerSub(o)}</div>}
              </div>
              <Button size="sm" variant={can ? 'accent' : 'default'} disabled={!can} onClick={() => { buyShopOffer(s, o); onMutate(); }}>
                {o.owned ? t('shop.owned') : `${o.price}💎`}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

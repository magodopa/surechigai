import "./sales-show.css";
import { useEffect, useState } from "react";
import { avatarFor } from "../../pixel/avatarSprite";
import { TREE } from "../../pixel/scene";
import { Sprite } from "../../pixel/Sprite";
import type { Order, Receipt } from "./sales";
import { OrderRow } from "./SalesReceipt";
import { CAFE_BUILDING, COIN, dishSprite, HILL, HILL_TREE_PALETTE, WINDOW_CLOUD } from "./sprites";

/** お客さん1人分の長さ。sales-show.css の動きは、この時間の中に収める */
const ORDER_MS = 2400;

interface Props {
  receipt: Receipt;
  /** 開店する前のお金 */
  startMoney: number;
  onFinish: () => void;
}

export function SalesShow({ receipt, startMoney, onFinish }: Props) {
  const [served, setServed] = useState(0);
  const { orders } = receipt;

  useEffect(() => {
    const timer = setTimeout(() => (served + 1 < orders.length ? setServed(served + 1) : onFinish()), ORDER_MS);
    return () => clearTimeout(timer);
  }, [served]);

  const done = orders.slice(0, served);
  const money = done.reduce((sum, order) => sum + order.total, startMoney);

  return (
    <>
      <div className="cafe-scene cafe-hill">
        <div className="cafe-scene__art" role="img" aria-label="丘の上の喫茶店に、お客さんが順番に入っていく">
          <Sprite {...WINDOW_CLOUD} scale={4} className="cafe-hill__cloud" />
          <div className="cafe-hill__ground" />
          <div className="cafe-hill__view">
            <Sprite {...HILL} scale={4} className="cafe-hill__slope" />
            <Sprite bitmap={TREE} palette={HILL_TREE_PALETTE} scale={4} className="cafe-hill__tree" />
            <Sprite {...CAFE_BUILDING} scale={4} className="cafe-hill__building" />
            {receipt.helper && <Sprite {...avatarFor(receipt.helper.id)} scale={2} className="cafe-hill__helper" />}
            <Visit key={served} order={orders[served]} />
          </div>
        </div>
        <p className="cafe-money">
          <Sprite {...COIN} scale={2} title="お金" />
          {money.toLocaleString()}
        </p>
      </div>

      <div className="cafe-panel">
        <h2 className="cafe-title">営業中</h2>
        <p className="cafe-sub" role="status">{served + 1}人目のお客さんです</p>
        {done.length > 0 && (
          <ul className="cafe-list">
            {done.map((order) => (
              <OrderRow key={order.customer.id} order={order} />
            ))}
          </ul>
        )}
        <div className="cafe-actions">
          <button className="px-button" onClick={onFinish}>
            とばす
          </button>
        </div>
      </div>
    </>
  );
}

/** 丘を登って店に入り、店から注文の吹き出しとお代が出る */
function Visit({ order }: { order: Order }) {
  return (
    <>
      <Sprite {...avatarFor(order.customer.id)} scale={2} className="cafe-hill__customer" />
      <div className="cafe-hill__bubble">
        {order.dishes.map((dish) => (
          <Sprite key={dish.id} {...dishSprite(dish.category)} scale={2} />
        ))}
      </div>
      <p className="cafe-hill__earned">
        <Sprite {...COIN} scale={2} />+{order.total.toLocaleString()}
      </p>
    </>
  );
}

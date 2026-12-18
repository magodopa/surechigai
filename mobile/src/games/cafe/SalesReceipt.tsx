import { displayName } from "../../format";
import { avatarFor } from "../../pixel/avatarSprite";
import { Sprite } from "../../pixel/Sprite";
import type { Order, Receipt } from "./sales";
import { COIN } from "./sprites";

export function SalesReceipt({ receipt, money }: { receipt: Receipt; money: number }) {
  return (
    <>
      <h2 className="cafe-title">売上</h2>
      <p className="cafe-sub">
        {receipt.helper && `${displayName(receipt.helper.name)}に手伝ってもらい、`}お客さんが{receipt.orders.length}人来ました
      </p>
      <div className="cafe-receipt">
        <ul>
          {receipt.orders.map((order) => (
            <OrderRow key={order.customer.id} order={order} />
          ))}
        </ul>
        {receipt.leftovers.length > 0 && (
          <div className="cafe-receipt__leftovers">
            <p className="cafe-soft">売れ残りは、半額で売れました</p>
            <ul>
              {receipt.leftovers.map(({ dish, count, total }) => (
                <li key={dish.id} className="cafe-receipt__line">
                  <span>
                    {dish.name} ×{count}
                  </span>
                  <span>+{total.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="cafe-receipt__total">
          <span>売上</span>
          <span>+{receipt.total.toLocaleString()}</span>
        </p>
      </div>
      <p className="cafe-balance">
        <span className="cafe-soft">いまのお金</span>
        <Sprite {...COIN} scale={2} />
        {money.toLocaleString()}
      </p>
    </>
  );
}

export function OrderRow({ order }: { order: Order }) {
  return (
    <li className="cafe-order">
      <Sprite {...avatarFor(order.customer.id)} scale={2} />
      <span>
        <span className="cafe-soft cafe-order__name">{displayName(order.customer.name)}</span>
        {order.dishes.map((dish) => dish.name).join("・")}
        {order.set && (
          <span className="cafe-order__set">
            {order.set.name} ×{order.set.multiplier}
          </span>
        )}
      </span>
      <span>+{order.total.toLocaleString()}</span>
    </li>
  );
}

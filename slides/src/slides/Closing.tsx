import { DotField } from "../DotField";
import "./hook.css";
import "./slides.css";

export function Closing() {
  return (
    <div className="hook">
      <DotField />
      <h2 className="hook-text">
        大学に行く理由に、
        <br />
        「<em>誰かに会えるかも</em>」を足す。
      </h2>
      <p className="thanks">ありがとうございました</p>
    </div>
  );
}

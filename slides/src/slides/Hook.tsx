import { DotField } from "../DotField";
import "./hook.css";

export function Hook() {
  return (
    <div className="hook">
      <DotField />
      <h1 className="hook-text">
        ゼミの<em>2時間</em>のためだけに
        <br />
        大学行くの、モチベなくなりませんか？
      </h1>
    </div>
  );
}

import "./demo.css";

const SCENES = [
  { id: "gate", label: "出迎え" },
  { id: "plaza", label: "広場" },
  { id: "cafe", label: "すれちがい喫茶" },
  { id: "library", label: "書庫のさがしもの" },
];

const Phones = () =>
  SCENES.map(({ id, label }) => (
    <figure className="phone" key={id}>
      <video src={`${import.meta.env.BASE_URL}demo/${id}.mp4`} autoPlay muted loop playsInline />
      <figcaption>{label}</figcaption>
    </figure>
  ));

export function Demo() {
  return (
    <div className="demo">
      <div className="demo-enter">
        <div className="demo-track">
          <Phones />
          <Phones />
        </div>
      </div>
    </div>
  );
}

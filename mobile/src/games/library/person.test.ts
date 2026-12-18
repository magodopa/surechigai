import { expect, test } from "bun:test";
import { drawAvatar } from "../../avatar/draw";
import { avatarFromKey } from "../../avatar/settings";
import { drawPose, PERSON_HEIGHT, PERSON_WIDTH, type Pose } from "./person";

const books = ["red", "blue", "green"];

test("身長と体型の端でも、本と手が絵の中に収まる", () => {
  for (const height of [0, 3, 6]) {
    for (const build of [0, 3, 6]) {
      const settings = { ...avatarFromKey("a"), height, build };
      for (const pose of ["read", "hold", "carry"] as Pose[]) {
        const { bitmap } = drawPose(settings, pose, books);
        expect(bitmap.length).toBe(PERSON_HEIGHT);
        expect(bitmap.every((row) => row.length === PERSON_WIDTH)).toBe(true);
        expect(bitmap.join("")).toContain("1");
      }
    }
  }
});

test("本を持たない姿は、アプリのアバターと同じ", () => {
  const settings = avatarFromKey("a");
  expect(drawPose(settings, "front", []).bitmap).toEqual([...drawAvatar(settings).bitmap]);
});

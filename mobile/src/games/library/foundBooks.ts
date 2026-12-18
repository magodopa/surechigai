const TITLES = [
  "忘れられた索引",
  "しおりの挟まった一冊",
  "夜の書庫の地図",
  "最後の閲覧記録",
  "古い蔵書印",
  "ひみつの貸出票",
  "雨音の写本",
  "あしたの目録",
];

/** 何こめの書庫で見つけた本か(1 から)で決まる題名。書庫が増えても、順にくり返す */
export const foundBookTitle = (library: number) => TITLES[(library - 1) % TITLES.length];

// no-public-images (A34): web/public/ holds no image file.
import { isUnder, listFiles } from "./files.ts";

const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif|ico|bmp|tiff?|apng|heic)$/i;

export function check(root: string): string[] {
  return listFiles(root)
    .filter((file) => isUnder(file, "web/public") && IMAGE.test(file))
    .map((file) => `${file}: web/public/ holds no image (A34)`);
}

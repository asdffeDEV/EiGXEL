import type { Theme } from "./types.ts";

export const MISTKEEP: Theme = {
  id: "mistkeep",
  base: "/art/mistkeep/grass.png",
  ground: {
    ",": { url: "/art/mistkeep/dirt.png", edged: true, joins: ",s" },
    "~": { url: "/art/mistkeep/water.png", edged: true, joins: "~" },
    s: { url: "/art/mistkeep-sa/floor.png", edged: false, joins: "s" },
  },
  objects: {
    castle: { url: "/art/mistkeep-sa/castle.png", width: 448, height: 500, frames: 1, foot: 0 },
    tower: { url: "/art/mistkeep-sa/tower.png", width: 96, height: 500, frames: 1, foot: 0 },
    house: { url: "/art/mistkeep-sa/house.png", width: 160, height: 160, frames: 1, foot: 0 },
    gate: { url: "/art/mistkeep-sa/gate.png", width: 192, height: 112, frames: 1, foot: 0 },
    fountain: { url: "/art/mistkeep-sa/fountain.png", width: 64, height: 64, frames: 3, fps: 6, foot: 0 },
    altar: { url: "/art/mistkeep-sa/altar.png", width: 32, height: 64, frames: 1, foot: 0 },
    anvil: { url: "/art/mistkeep/anvil.png", width: 64, height: 32, frames: 1, foot: 0 },
    forge: { url: "/art/mistkeep/forge.png", width: 64, height: 128, frames: 3, fps: 6, foot: 0 },
    pine: { url: "/art/mistkeep/pine.png", width: 96, height: 144, frames: 2, foot: 28 },
    barrel: { url: "/art/mistkeep/barrel.png", width: 32, height: 64, frames: 1, foot: 4 },
    grave: { url: "/art/mistkeep-sa/graves.png", width: 32, height: 64, frames: 6, foot: 0 },
    torch: { url: "/art/mistkeep-sa/torch.png", width: 32, height: 64, frames: 1, foot: 4 },
  },
  light: { ambient: [0.27, 0.31, 0.43], torch: 0xff9e47, window: 0xffb45e },
  fog: { color: 0x9fb4d8, alpha: 0.16 },
  particles: "embers",
};

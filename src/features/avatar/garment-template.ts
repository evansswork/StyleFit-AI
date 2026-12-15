import type { Item } from "../styling/engine";

export function garmentTemplate(item: Pick<Item, "name" | "slot">) {
  switch (item.slot) {
    case "top": return /ka[ou]s|t[- ]?shirt/i.test(item.name) ? "Tee" : "Shirt";
    case "bottom": return /jeans|denim/i.test(item.name) ? "Denim" : "Chinos";
    case "shoes": return /sneaker|trainer|olahraga/i.test(item.name) ? "Trainers" : "Shoes";
    case "outer": return "Outer";
  }
}

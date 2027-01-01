// Photos of every flavour on the menu, shared by the Flavours browser and "Available right now".
import AmlaImg from "./images/fruits/Amla.webp";
import AppleImg from "./images/fruits/Apple.webp";
import AvocadoImg from "./images/fruits/Avocado.webp";
import BananaImg from "./images/fruits/Banana.webp";
import BeriImg from "./images/fruits/Beri.webp";
import CherryImg from "./images/fruits/Cherry.webp";
import CocoaImg from "./images/fruits/Cocoa.webp";
import CoconutImg from "./images/fruits/Coconut.webp";
import CustardImg from "./images/fruits/Custard.webp";
import DatesplamImg from "./images/fruits/Datesplam.webp";
import DragonFruitImg from "./images/fruits/Dragon fruit.webp";
import FigImg from "./images/fruits/Fig.webp";
import GrapesImg from "./images/fruits/Grapes.webp";
import GuavaImg from "./images/fruits/Guava.webp";
import JackfruitImg from "./images/fruits/Jackfruit.webp";
import KiwiImg from "./images/fruits/Kiwi.webp";
import LycheeImg from "./images/fruits/Lychee Love.webp";
import MangoImg from "./images/fruits/Mango.webp";
import MuskmelonImg from "./images/fruits/Muskmelon.webp";
import PapayaImg from "./images/fruits/Papaya.webp";
import PassionFruitImg from "./images/fruits/Passion fruit.webp";
import PeachImg from "./images/fruits/Peach.webp";
import PearImg from "./images/fruits/Pear.webp";
import PineappleImg from "./images/fruits/Pineapple.webp";
import PomogranateImg from "./images/fruits/Pomogranate.webp";
import SapotaImg from "./images/fruits/Sapota.webp";
import StrawberryImg from "./images/fruits/Strawberry.webp";
import WatermelonImg from "./images/fruits/Watermelon.webp";
import BeetrootImg from "./images/vegetables/Beetroot.webp";
import CarrotImg from "./images/vegetables/Carrot.webp";
import CornImg from "./images/vegetables/Corn.webp";
import CucumberImg from "./images/vegetables/Cucumber.webp";
import GarlicImg from "./images/vegetables/Garlic.webp";
import GreenChillyImg from "./images/vegetables/Green chilli.webp";
import MintImg from "./images/vegetables/Mint.webp";
import PumpkinImg from "./images/vegetables/Pumpkin.webp";
import SweetPotatoImg from "./images/vegetables/Sweet Potato.webp";
import TomatoImg from "./images/vegetables/Tomato.webp";
import HibiscusImg from "./images/flowers/Hibiscus.webp";
import JasmineImg from "./images/flowers/Jasmine.webp";
import RoseImg from "./images/flowers/Rose.webp";
import SunflowerImg from "./images/flowers/Sunflower Butter.webp";
import AlmondImg from "./images/nuts/Almond.webp";
import BlackWalnutImg from "./images/nuts/Black Walnut.webp";
import CashewImg from "./images/nuts/Cashew Nut.webp";
import GroundnutsImg from "./images/nuts/Groundnuts.webp";
import PistachioImg from "./images/nuts/Pistachio.webp";
import SesameImg from "./images/nuts/Sesame.webp";
import WalnutImg from "./images/nuts/Walnut.webp";
import CardamonImg from "./images/spices/Cardamon.webp";
import CinnamonImg from "./images/spices/Cinnamon.webp";
import FennelImg from "./images/spices/Fennel.webp";
import AloeVeraImg from "./images/herbal/Aloe Vera.webp";
import BasilImg from "./images/herbal/Basil.webp";
import fruitsCat from "./images/categories/fruits.webp";
import vegetablesCat from "./images/categories/vegetables.webp";
import flowersCat from "./images/categories/flowers.webp";
import nutsCat from "./images/categories/nuts.webp";
import spicesCat from "./images/categories/spices.webp";
import herbalCat from "./images/categories/herbal.webp";

export const productImageMap = {
  // Fruits
  "Banana": BananaImg,
  "Papaya": PapayaImg,
  "Sapota": SapotaImg,
  "Muskmelon": MuskmelonImg,
  "Amla": AmlaImg,
  "Pineapple": PineappleImg,
  "Grape": GrapesImg,
  "Pear": PearImg,
  "Kiwi": KiwiImg,
  "Apple": AppleImg,
  "Cherry": CherryImg,
  "Strawberry": StrawberryImg,
  "Cocoa": CocoaImg,
  "Pomegranate": PomogranateImg,
  "Avocado": AvocadoImg,
  "Jackfruit": JackfruitImg,
  "Beri": BeriImg,
  "Mango": MangoImg,
  "Guava": GuavaImg,
  "Watermelon": WatermelonImg,
  "Custard Apple": CustardImg,
  "Coconut": CoconutImg,
  "Lychee Love": LycheeImg,
  "Peach": PeachImg,
  "Passion Fruit Paradise": PassionFruitImg,
  "Dragon Fruit Delight Plum": DragonFruitImg,
  "Datesplam": DatesplamImg,
  "Fig": FigImg,
  // Vegetables
  "Beetroot": BeetrootImg,
  "Carrot": CarrotImg,
  "Green Chilly": GreenChillyImg,
  "Sweet Potato": SweetPotatoImg,
  "Cucumber": CucumberImg,
  "Pumpkin": PumpkinImg,
  "Mint": MintImg,
  "Tomato": TomatoImg,
  "Garlic": GarlicImg,
  "Corn": CornImg,
  "Hibiscus": HibiscusImg,
  "Jasmine": JasmineImg,
  "Sunflower Butter": SunflowerImg,
  "Rose": RoseImg,
  "Almond": AlmondImg,
  "Ground Nuts": GroundnutsImg,
  "Walnut": WalnutImg,
  "Black Walnut": BlackWalnutImg,
  "Cashew Nut": CashewImg,
  "Pistachio": PistachioImg,
  "Sesame": SesameImg,
  "Cinnamon": CinnamonImg,
  "Cardamon": CardamonImg,
  "Fennel": FennelImg,
  "Aloe Vera": AloeVeraImg,
  "Basil": BasilImg,
  };

export const categoryImages = {
  fruits: fruitsCat, vegetables: vegetablesCat, flowers: flowersCat,
  nuts: nutsCat, spices: spicesCat, herbal: herbalCat, herbals: herbalCat,
};

// Extra spellings stock names use
const ALIASES = { guva: "Guava", grapes: "Grape", "green chilli": "Green Chilly", groundnut: "Ground Nuts", "ground nut": "Ground Nuts", cashew: "Cashew Nut", cardamom: "Cardamon", pomogranate: "Pomegranate", custard: "Custard Apple", lychee: "Lychee Love", "passion fruit": "Passion Fruit Paradise", "dragon fruit": "Dragon Fruit Delight Plum", dates: "Datesplam", sunflower: "Sunflower Butter", tulsi: "Basil", aloe: "Aloe Vera" };
const norm = (s = "") => s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const KEYS = [
  ...Object.keys(productImageMap).map((k) => [norm(k), productImageMap[k]]),
  ...Object.entries(ALIASES).map(([k, v]) => [norm(k), productImageMap[v]]),
].filter(([, img]) => img).sort((a, b) => b[0].length - a[0].length); // longest name wins ("black walnut" before "walnut")

// Photo for a stock item: exact flavour, or a flavour named inside it ("Red Banana" -> Banana).
// No match returns null so the card shows the category template, never an unrelated photo.
export function imageForFlavour(name) {
  const n = ` ${norm(name)} `;
  const hit = KEYS.find(([k]) => n.includes(` ${k} `));
  return hit ? hit[1] : null;
}

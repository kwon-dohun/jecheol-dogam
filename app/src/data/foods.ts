import data from "../../data/foods.json";
import type { Food } from "../domain/food";

export const FOODS = data.foods as Food[];
export const foodById = (id: string) => FOODS.find((f) => f.id === id);

import {
  ArrowLeftRight, Baby, Banknote, BedDouble, Beer, Bike, Book, Briefcase, Bus, Car, CarTaxiFront,
  CircleHelp, Clapperboard, Coffee, CreditCard, Dog, Droplets, Dumbbell, Ellipsis, Flame, Fuel,
  Gamepad2, Gift, Globe, GraduationCap, Hammer, HandCoins, Heart, HeartPulse, House, Landmark,
  MapPin, Music, Package, PartyPopper, PawPrint, Percent, PiggyBank, Pill, Pizza, Plane, Receipt,
  Repeat, Scissors, Shield, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sofa, SquareParking,
  Star, Stethoscope, Store, Ticket, TrainFront, TrendingUp, Tv, Undo2, Utensils, Wallet, Wifi,
  Wrench, Zap, type LucideIcon,
} from 'lucide-react';

/** Iconos que se pueden asignar a una categoría. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Utensils, ShoppingCart, Coffee, Pizza, Beer, Bike, Car, Fuel, SquareParking, TrainFront, Bus,
  CarTaxiFront, Wrench, House, Zap, Droplets, Flame, Wifi, Sofa, Hammer, Shirt, Smartphone,
  ShoppingBag, Store, Package, PartyPopper, Ticket, Clapperboard, Music, Dumbbell, Gamepad2, Book,
  HeartPulse, Pill, Stethoscope, Scissors, Heart, Repeat, Tv, Plane, BedDouble, MapPin, Globe,
  Gift, Banknote, Landmark, Shield, GraduationCap, Baby, PawPrint, Dog, Wallet, Briefcase, Percent,
  Undo2, HandCoins, CreditCard, TrendingUp, PiggyBank, ArrowLeftRight, Receipt, Star, Ellipsis,
  CircleHelp,
};

export function iconFor(name: string | undefined): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || Receipt;
}

export const seriesVar = (slot: number) => `var(--s${slot >= 0 && slot <= 8 ? slot : 0})`;
export const onSeriesVar = (slot: number) => `var(--on-s${slot >= 0 && slot <= 8 ? slot : 0})`;

/** Nombres de los ocho tonos, para el selector de color. */
export const COLOR_NAMES = ['Gris', 'Azul', 'Naranja', 'Turquesa', 'Amarillo', 'Rosa', 'Verde', 'Violeta', 'Rojo'];

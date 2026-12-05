import {
  BusFront,
  BriefcaseBusiness,
  Clapperboard,
  Coffee,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Plane,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

const categoryRules = [
  { pattern: /salary|income|payroll/i, icon: Wallet },
  { pattern: /freelance|business|work/i, icon: BriefcaseBusiness },
  { pattern: /coffee|cafe/i, icon: Coffee },
  { pattern: /grocer|market/i, icon: ShoppingBasket },
  { pattern: /food|restaurant|dining/i, icon: Utensils },
  { pattern: /travel|flight|holiday|trip/i, icon: Plane },
  { pattern: /transport|metro|fuel|cab|bus/i, icon: BusFront },
  { pattern: /shopping|clothes|retail/i, icon: ShoppingBag },
  { pattern: /housing|rent|home|mortgage/i, icon: House },
  { pattern: /utilit|electric|water|internet|bill/i, icon: Zap },
  { pattern: /health|medical|doctor|pharmacy/i, icon: HeartPulse },
  { pattern: /entertain|movie|music|game/i, icon: Clapperboard },
  { pattern: /education|course|school|book/i, icon: GraduationCap },
  { pattern: /invest|saving|bank/i, icon: Landmark },
];

export const getCategoryIcon = (category = '') => {
  const rule = categoryRules.find((item) => item.pattern.test(category));
  return rule ? rule.icon : Tag;
};

export const CategoryIcon = ({ category, size = 16, ...props }) => {
  const Icon = getCategoryIcon(category);
  return <Icon size={size} aria-hidden="true" {...props} />;
};

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export { isFullPageLink } from './links';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { ProjectTypeHint } from '../types/analysis';

export interface ExampleRequest {
  id: string;
  label: string;
  projectTypeHint: ProjectTypeHint;
  badge: string;
  text: string;
}

export const DEMO_EXAMPLES: ExampleRequest[] = [
  {
    id: 'website',
    label: 'Restaurant Website',
    projectTypeHint: 'website',
    badge: 'Website',
    text: 'Build a modern website for my restaurant quickly.',
  },
  {
    id: 'ecommerce',
    label: 'Online Store',
    projectTypeHint: 'ecommerce',
    badge: 'E-Commerce',
    text: 'Create an online store with product pages, payment integration and a clean design.',
  },
  {
    id: 'mobile_app',
    label: 'Home Tutor App',
    projectTypeHint: 'mobile_app',
    badge: 'Mobile App',
    text: 'Build an app like Uber for home tutors with login and payment features.',
  },
  {
    id: 'general_software',
    label: 'Inventory System',
    projectTypeHint: 'general_software',
    badge: 'Software',
    text: 'Create a simple inventory management system for a small business.',
  },
];

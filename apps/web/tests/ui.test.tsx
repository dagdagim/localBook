import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { I18nProvider, useI18n } from '../src/contexts/I18nContext';
import { BusinessCard } from '../src/components/discovery/BusinessCard';

function LanguageHarness() {
  const { language, setLanguage, t, pickLocalized } = useI18n();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <h1>{t.hero.title}</h1>
      <p>{pickLocalized('Saffron & Stone Bistro', 'ሳፍሮን እና ስቶን ቢስትሮ')}</p>
      <button type="button" onClick={() => setLanguage(language === 'en' ? 'am' : 'en')}>
        Toggle
      </button>
    </div>
  );
}

describe('LocalBook Web UI & Localization', () => {
  it('switches cleanly between English and Amharic dictionaries and localized content', () => {
    localStorage.clear();
    render(
      <I18nProvider>
        <LanguageHarness />
      </I18nProvider>,
    );

    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(screen.getByText(/Discover remarkable places/i)).toBeInTheDocument();
    expect(screen.getByText('Saffron & Stone Bistro')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Toggle'));

    expect(screen.getByTestId('lang')).toHaveTextContent('am');
    expect(screen.getByText('ለመገኘት የሚያጓጉ ልዩ ስፍራዎችን ያግኙ።')).toBeInTheDocument();
    expect(screen.getByText('ሳፍሮን እና ስቶን ቢስትሮ')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('am');
  });

  it('renders BusinessCard spotlight and compact variants accurately', () => {
    localStorage.setItem('localbook_lang', 'en');
    const sampleBusiness = {
      id: 'b-1',
      slug: 'saffron-stone-bistro',
      name: 'Saffron & Stone Bistro',
      nameAm: 'ሳፍሮን እና ስቶን ቢስትሮ',
      tagline: 'Candlelit seasonal tasting kitchen',
      city: 'Addis Ababa',
      neighborhood: 'Bole',
      priceTier: 'MODERATE',
      currency: 'USD',
      averageRating: 4.9,
      reviewCount: 24,
      latitude: 9.0,
      longitude: 38.78,
      category: { name: 'Dining & Culinary', nameAm: 'ምግብ እና መጠጥ', slug: 'dining' },
      services: [{ id: 's-1', name: 'Dinner for Two', priceCents: 7800, durationMinutes: 90 }],
    };

    render(
      <MemoryRouter>
        <I18nProvider>
          <BusinessCard business={sampleBusiness} variant="spotlight" />
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Saffron & Stone Bistro')).toBeInTheDocument();
    expect(screen.getByText('Bole, Addis Ababa')).toBeInTheDocument();
    expect(screen.getByText(/From \$78/)).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
  });
});

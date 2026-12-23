// OneTake AI - Airwallex plans (card payments through Airwallex Hosted Billing Checkout)
// The Airwallex equivalent of pricing-data.js. Pages declare their plans by key:
//   <button data-airwallex-plan="challenge-yearly">...</button>
// Price IDs, sales windows and redirect pages are NOT here: they live in
// edge-scripts/airwallex-checkout.ts, which only accepts the plan keys below.
// Prices are in EUR excl. VAT and are not localized (Paddle's localizer can't convert them).

window.AIRWALLEX_CONFIG = {
    // Public URL of Bunny Edge Script 99045 (edge-scripts/airwallex-checkout.ts), on our own
    // domain: filters block *.bunny.run more often
    endpoint: 'https://directpayments.onetake.ai',
    // Sandbox deployment of the same file (Bunny Edge Script 101151), used with ?environment=sandbox
    sandboxEndpoint: 'https://beta.directpayments.onetake.ai',

    supportEmail: 'contact@goodvibes.onetake.ai',

    plans: {
        'challenge-yearly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 999,                 // EUR excl. VAT, for conversion tracking
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an'
        },
        'challenge-quarterly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre'
        },
        // Current and former OneTake customers (/4dcm/acces-challenge/): same offer, no deadline
        'challenge-access-yearly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an'
        },
        // Shown on /4dcm/acces-challenge/ only with ?plan=quarterly
        'challenge-access-quarterly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre'
        },
        // Customers who cancelled OneTake in the past (/4dcm/comeagain-challenge/): same offer.
        // checkoutIntro replaces the popup intro: the same email reactivates the old account
        'challenge-comeback-yearly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an',
            checkoutIntro: 'Indique ton prénom et la même adresse email que ton ancien compte OneTake\u00a0: c\'est elle qui te permet de retrouver tes vidéos.'
        },
        // Shown on /4dcm/comeagain-challenge/ only with ?plan=quarterly
        'challenge-comeback-quarterly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre',
            checkoutIntro: 'Indique ton prénom et la même adresse email que ton ancien compte OneTake\u00a0: c\'est elle qui te permet de retrouver tes vidéos.'
        },
        // New members: never customers, or tried OneTake without staying (/4dcm/rejoindre-challenge/).
        // Same offer; the deadline is per link (?sent_on=, see /4dcm/rejoindre-challenge/deadline.js)
        'challenge-join-yearly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an'
        },
        // Shown on /4dcm/rejoindre-challenge/ only with ?plan=quarterly
        'challenge-join-quarterly': {
            name: 'Le Challenge des Experts à Haute Valeur',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre'
        },
        // Coachs et Formateurs : ventes record pendant Black Friday (/4dcm/black-friday-coaching/offre/).
        // Same price as the Challenge, which is included. Quarterly plans: last 2 days only (see
        // /4dcm/black-friday-coaching/app.js). The same applies to the -access- and -comeback- plans
        'bf-coaching-yearly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an'
        },
        'bf-coaching-quarterly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre'
        },
        // Current OneTake customers (/4dcm/black-friday-coaching/clients/)
        'bf-coaching-access-yearly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an'
        },
        'bf-coaching-access-quarterly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre'
        },
        // Customers who cancelled OneTake (/4dcm/black-friday-coaching/retour/): same email reactivates the old account
        'bf-coaching-comeback-yearly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / an',
            checkoutIntro: 'Indique ton prénom et la même adresse email que ton ancien compte OneTake\u00a0: c\'est elle qui te permet de retrouver tes vidéos.'
        },
        'bf-coaching-comeback-quarterly': {
            name: 'Coachs et Formateurs\u00a0: ventes record pendant Black Friday',
            value: 299,
            currency: 'EUR',
            priceLabel: '299\u00a0€ HT / trimestre',
            checkoutIntro: 'Indique ton prénom et la même adresse email que ton ancien compte OneTake\u00a0: c\'est elle qui te permet de retrouver tes vidéos.'
        },
        // Black Friday 2026 (/4dcm/black-friday/): the Cercle, La Sellette, all courses, OneTake Scale and the
        // Challenge. Three billing cycles, all shown from the opening (Fri Nov 27) to Mon Nov 30
        'bf-cercle-quarterly': {
            name: 'Offre Black Friday\u00a0: le Cercle des Experts à Haute Valeur',
            value: 999,
            currency: 'EUR',
            priceLabel: '999\u00a0€ HT / 12 semaines'
        },
        'bf-cercle-monthly': {
            name: 'Offre Black Friday\u00a0: le Cercle des Experts à Haute Valeur',
            value: 399,
            currency: 'EUR',
            priceLabel: '399\u00a0€ HT / 4 semaines'
        },
        'bf-cercle-yearly': {
            name: 'Offre Black Friday\u00a0: le Cercle des Experts à Haute Valeur',
            value: 3495,
            currency: 'EUR',
            priceLabel: '3\u00a0495\u00a0€ HT / an'
        },
        // Le Cercle des Experts à Haute Valeur (/sparta/le-cercle/): inscription/ for accepted new members,
        // renouvellement/ (-membre-) for 2026 members, at -50 % then -25 %. value: the first payment
        'cercle2027-1x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 12000,
            currency: 'EUR',
            priceLabel: '12\u00a0000\u00a0€ HT'
        },
        'cercle2027-3x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 4000,
            currency: 'EUR',
            priceLabel: '3 × 4\u00a0000\u00a0€ HT'
        },
        'cercle2027-mensuel': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 1199,
            currency: 'EUR',
            priceLabel: '1\u00a0199\u00a0€ HT / mois pendant 12 mois'
        },
        'cercle2027-membre-50-1x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 6000,
            currency: 'EUR',
            priceLabel: '6\u00a0000\u00a0€ HT'
        },
        'cercle2027-membre-50-3x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 2000,
            currency: 'EUR',
            priceLabel: '3 × 2\u00a0000\u00a0€ HT'
        },
        'cercle2027-membre-50-mensuel': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 599.5,
            currency: 'EUR',
            priceLabel: '599,50\u00a0€ HT / mois pendant 12 mois'
        },
        'cercle2027-membre-25-1x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 9000,
            currency: 'EUR',
            priceLabel: '9\u00a0000\u00a0€ HT'
        },
        'cercle2027-membre-25-3x': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 3000,
            currency: 'EUR',
            priceLabel: '3 × 3\u00a0000\u00a0€ HT'
        },
        'cercle2027-membre-25-mensuel': {
            name: 'Le Cercle des Experts à Haute Valeur',
            value: 899.25,
            currency: 'EUR',
            priceLabel: '899,25\u00a0€ HT / mois pendant 12 mois'
        }
    }
};

/** How someone looks. Change these and any couple can be made. */
export interface PersonLook {
  skin: string;
  hair: string;
  hairStyle: 'long' | 'short';
  top: string;
  trousers: string;
  shoes: string;
}

export interface CatLook {
  fur: string;
  patches: string;
  chest: string;
}

export const LOOKS: { personA: PersonLook; personB: PersonLook; cat: CatLook } = {
  personA: {
    skin: '#e3a57c',
    hair: '#b4532a',
    hairStyle: 'long',
    top: '#f2b632',
    trousers: '#4c3a63',
    shoes: '#2a1d18',
  },
  personB: {
    skin: '#a86b48',
    hair: '#17100d',
    hairStyle: 'short',
    top: '#f1ead8',
    trousers: '#27344f',
    shoes: '#6b3f22',
  },
  // Pale with dark patches: it shows on clothes, chairs, the sofa, the rug and by the fire.
  cat: { fur: '#fbf6ea', patches: '#3b3a42', chest: '#ffffff' },
};

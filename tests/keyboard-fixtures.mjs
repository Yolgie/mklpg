// Expected overlaps from xkeyboard-config 2.42, using us(basic) as primary.
// Compare the first two levels of each printable physical key (US ANSI positions).
// https://gitlab.freedesktop.org/xkeyboard-config/xkeyboard-config/-/tree/xkeyboard-config-2.42/symbols
export const keyboardFixtures = [
  { id: 'dvorak', variant: 'us(dvorak)', label: 'Dvorak', chars: "!#$%&()*0123456789@AM\\^`am|~" },
  { id: 'colemak', variant: 'us(colemak)', label: 'Colemak', chars: "!\"#$%&'()*+,-./0123456789<=>?@ABCHMQVWXZ[\\]^_`abchmqvwxz{|}~" },
  { id: 'colemak_dh', variant: 'us(colemak_dh_ortho)', label: 'Colemak-DH', chars: "!\"#$%&'()*+,-./0123456789<=>?@ACGQWXZ[\\]^_`acgqwxz{|}~" },
  { id: 'workman', variant: 'us(workman)', label: 'Workman', chars: "!\"#$%&'()*+,-./0123456789<=>?@AGQSXZ[\\]^_`agqsxz{|}~" },
  { id: 'azerty', variant: 'fr(azerty)', label: 'AZERTY (French, legacy)', chars: '+=BCDEFGHIJKLNOPRSTUVXYbcdefghijklnoprstuvxy' },
  { id: 'azerty_afnor', variant: 'fr(afnor)', label: 'AZERTY (French, AFNOR)', chars: ',BCDEFGHIJKLNOPRSTUVXYbcdefghijklnoprstuvxy' },
  { id: 'qwertz', variant: 'de(basic)', label: 'QWERTZ (German)', chars: '!$%,.0123456789ABCDEFGHIJKLMNOPQRSTUVWXabcdefghijklmnopqrstuvwx' },
];

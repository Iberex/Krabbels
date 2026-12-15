const FOUT = /error|fout|exception|traceback|in gebruik/i;

// Meldingen waarvan we weten dat ze niets kapot maken (zie femto/SDK-FOUTEN.md).
// Ze komen wel in de log, maar niet in de lijst met fouten.
const ONSCHULDIG = [
  // De Orbbec-SDK schrijft bij elke camerastart de sync-instelling "één camera, geen
  // sync-kabel"; de Femto weigert dat soms, maar staat daar standaard al op.
  /ob_device_set_structured_data, exception: 7/,
];

export function isFout(soort, regel) {
  if (ONSCHULDIG.some((patroon) => patroon.test(regel))) return false;
  return soort === "fout" || FOUT.test(regel);
}

// R02, repertório funcional do kit Fio-Mestre 1.3. O rótulo vem do controle.
export function FioIcon({ name }: { name: string }) {
  const id = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return (
    <svg className="tdv-fio-icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <use href={`/icons/fio-mestre/oficio/funcoes.svg#${id}`} />
    </svg>
  );
}

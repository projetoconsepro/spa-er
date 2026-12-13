const paraNumero = (valor) => {
  if (typeof valor === "number") return valor;
  const numero = parseFloat(String(valor).replace(/\./g, "").replace(",", "."));
  return Number.isNaN(numero) ? 0 : numero;
};

const formatarReais = (valor) =>
  paraNumero(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

export { paraNumero, formatarReais };

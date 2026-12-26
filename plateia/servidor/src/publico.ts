// O público inventado que aparece quando as vendas abrem.
const nomes = [
  'Alice', 'Ana', 'Antônio', 'Beatriz', 'Benício', 'Bruno', 'Caio', 'Camila', 'Cecília', 'Clara',
  'Daniel', 'Davi', 'Diego', 'Elisa', 'Enzo', 'Fernanda', 'Gabriel', 'Helena', 'Heitor', 'Igor',
  'Isabela', 'João', 'Júlia', 'Lara', 'Laura', 'Leandro', 'Lívia', 'Lucas', 'Luiza', 'Manuela',
  'Marcos', 'Mariana', 'Mateus', 'Miguel', 'Nina', 'Otávio', 'Paulo', 'Pedro', 'Rafael', 'Raquel',
  'Renata', 'Rita', 'Rodrigo', 'Samuel', 'Sofia', 'Teresa', 'Tiago', 'Valentina', 'Vicente', 'Yasmin',
];
const sorteia = <T>(lista: ArrayLike<T>) => lista[Math.floor(Math.random() * lista.length)];

export const sorteiaNome = () => `${sorteia(nomes)} ${sorteia('ABCDEFGLMNOPRSTV')}.`;

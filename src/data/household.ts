import type { Topic, VocabularyCard, VocabularyContext } from '../types'

const shoppingNumbers = new Set([11,12,13,14,15,16,17,20,21,22,30,31,32])
export function wasShopping(id: string) {
  return id.startsWith('housework-') && shoppingNumbers.has(Number(id.slice('housework-'.length)))
}
export const householdContexts: Record<string, VocabularyContext> = {}
function word(lodId: string, luxembourgish: string, russian: string, answer: string, sentenceLux: string, sentenceRu: string): VocabularyCard {
  const id = 'daily-' + lodId.toLowerCase()
  const file = lodId.toLowerCase() + '.m4a'
  householdContexts[id] = { sentenceLux, sentenceRu, answer }
  return { id, lodId, luxembourgish, russian, lodAudioUrl: 'https://lod.lu/uploads/AAC/' + file, lodCachedAudioUrl: './audio/lod/' + file }
}

export function splitHousehold(topic: Topic): Topic[] {
  if (topic.id !== 'housework') return [topic]
  const shoppingWord = (card: VocabularyCard) => ['housework-maart','housework-zesummen'].includes(card.id)
  return [{
    ...topic, titleLux: 'De Stot maachen', titleRu: 'Домашние дела', eyebrow: 'Botzen · Hausaarbecht · Hausdéieren',
    sentences: topic.sentences.filter(s => !wasShopping(s.id)),
    vocabulary: [
      ...topic.vocabulary.filter(w => !shoppingWord(w)),
      word('BOTZFIRMA1', 'd’Botzfirma', 'клининговая компания', 'Botzfirma', 'Mir hu keng Botzfirma.', 'Мы не пользуемся услугами клининговой компании.'),
      word('HAUSDEIER1', 'd’Hausdéier', 'домашнее животное', 'Hausdéier', 'Mir hu keen Hausdéier.', 'У нас нет питомца.'),
      word('KEMMEREN1', 'sech ëm eppes këmmeren', 'заботиться о чём-либо', 'këmmeren', 'Ech këmmeren mech ëm de Mupp.', 'Я забочусь о собаке.'),
    ],
  }, {
    id: 'shopping', titleLux: 'Akafen', titleRu: 'Покупки', eyebrow: 'Kommissiounen · Clientskaart · Scanner',
    color: 'gold', icon: 'shopping',
    sentences: topic.sentences.filter(s => wasShopping(s.id)),
    vocabulary: [
      ...topic.vocabulary.filter(shoppingWord),
      word('CLIENTSKAART1', 'd’Clientskaart', 'карта лояльности', 'Clientskaart', 'Hutt Dir eng Clientskaart?', 'У вас есть карта лояльности?'),
      word('RABATT1', 'de Rabatt', 'скидка', 'Rabatt', 'Mat der Kaart kréien ech Rabatt.', 'С картой я получаю скидку.'),
      word('SCANNER1', 'de Scanner', 'сканер', 'Scanner', 'De Scanner geet net.', 'Сканер не работает.'),
      word('SCANNEN1', 'scannen', 'сканировать', 'scannen', 'Ech scannen d’Produite selwer.', 'Я сам сканирую товары.'),
      word('KEESS1', 'd’Keess', 'касса', 'Keess', 'Ech waarden an der Keess.', 'Я жду у кассы.'),
      word('AKAFEN1', 'akafen', 'делать покупки', 'akafen', 'Mir ginn zesummen akafen.', 'Мы вместе идём за покупками.'),
    ],
  }]
}

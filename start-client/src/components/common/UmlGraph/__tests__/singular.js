import plural from '../plural'
import singular from '../singular'

describe('singular', () => {
  it('should be the way back from plural', () => {
    ;(
      'address analysis box branch bus category child cookie customer day hero ' +
      'house human key movie orderItem person potato quiz shelf status tax ' +
      'user warehouse woman'
    )
      .split(' ')
      .forEach(word => expect(singular(plural(word))).toBe(word))
  })

  it('should know what the names of tables end with', () => {
    ;[
      ['people', 'person'],
      ['userAddresses', 'userAddress'],
      ['orderStatuses', 'orderStatus'],
      ['taxes', 'tax'],
      ['purchases', 'purchase'],
      ['menus', 'menu'],
      ['women', 'woman'],
      ['mice', 'mouse'],
      ['Companies', 'Company'],
    ].forEach(([many, one]) => expect(singular(many)).toBe(one))
  })

  it('should leave what is no plural', () => {
    ;[
      'user',
      'address',
      'status',
      'news',
      'series',
      'gps',
      'orderSms',
      'analysis',
      'kubernetes',
    ].forEach(word => expect(singular(word)).toBe(word))
  })
})

import plural from '../plural'

describe('plural', () => {
  // As evo-inflector does it, which the API uses.
  it.each([
    ['book', 'books'],
    ['category', 'categories'],
    ['day', 'days'],
    ['box', 'boxes'],
    ['class', 'classes'],
    ['dish', 'dishes'],
    ['shelf', 'shelves'],
    ['person', 'persons'],
    ['child', 'children'],
    ['salesman', 'salesmen'],
    ['human', 'humans'],
    ['photo', 'photos'],
    ['hero', 'heroes'],
    ['series', 'series'],
    ['analysis', 'analyses'],
    ['bus', 'buses'],
    ['orderItem', 'orderItems'],
    ['stepChild', 'stepChildren'],
    ['bookSeries', 'bookSeries'],
    ['popQuiz', 'popQuizzes'],
    ['userPhoto', 'userPhotos'],
    ['itemDTO', 'itemDTOes'],
  ])('should turn %s into %s', (one, many) => {
    expect(plural(one)).toBe(many)
  })
})

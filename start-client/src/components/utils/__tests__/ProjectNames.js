import { getApplicationName, getPackageName } from '../ProjectNames'

describe('ProjectNames', () => {
  // What the API answered for each name and package.
  it.each([
    ['demo', 'DemoApplication', 'com.example.demo', 'com.example.demo'],
    ['my-shop', 'MyShopApplication', 'org.acme.my-shop', 'org.acme.my_shop'],
    [
      'my_shop app',
      'MyShopAppApplication',
      'org.acme.my_shop app',
      'org.acme.my_shop.app',
    ],
    ['2shop', 'Application', 'org.acme.2shop', 'org.acme._shop'],
    [
      'orderApplication',
      'OrderApplication',
      'org.new.order',
      'com.example.demo',
    ],
    ['HTTPServer', 'HttpServerApplication', 'org.acme.2', 'org.acme2'],
    ['SpringBoot', 'Application', 'org.springframework', 'com.example.demo'],
    ['café', 'CafeApplication', 'a.café', 'a.cafe'],
    ['a.b', 'Application', 'a..b.', 'a.b'],
    ['XMLHttpRequest2', 'XmlHttpRequest2Application', 'com.123.x', 'com._3.x'],
    ['shop!', 'Application', '2.a', 'com.example.demo'],
    ['my:shop  v2', 'MyShopV2Application', 'Org.ACME', 'Org.ACME'],
    ['spring', 'Application', '1', 'com.example.demo'],
    ['ab_CDe', 'AbCDeApplication', 'com.record.var', 'com.record.var'],
    ['mañana Shop', 'MananaShopApplication', 'x.12ab.c', 'x._ab.c'],
  ])('should name %s as the API does', (name, application, path, folder) => {
    expect(getApplicationName(name)).toBe(application)
    expect(getPackageName(path, 'com.example.demo')).toBe(folder)
  })
})

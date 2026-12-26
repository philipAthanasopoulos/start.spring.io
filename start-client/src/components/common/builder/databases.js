import get from 'lodash/get'
import { BiLogoMicrosoft } from 'react-icons/bi'
import { GrMysql, GrOracle } from 'react-icons/gr'
import { LuCoffee } from 'react-icons/lu'
import {
  SiMariadb,
  SiMongodb,
  SiPostgresql,
  SiRedis,
  SiSqlite,
} from 'react-icons/si'

// The keys are the ids of the drivers on the server, and the versions are the
// ones of its Database.java. `url` is where one that runs on your own computer
// is found by default.
const databases = [
  {
    key: 'postgresql',
    text: 'PostgreSQL',
    Icon: SiPostgresql,
    color: '#008bb9',
    drivers: ['org.postgresql:postgresql'],
    versions: ['18', '17', '16', '15'],
    url: name => `jdbc:postgresql://localhost:5432/${name}`,
  },
  {
    key: 'mysql',
    text: 'MySQL',
    Icon: GrMysql,
    color: '#00758F',
    drivers: ['com.mysql:mysql-connector-j'],
    versions: ['9.7', '8.4'],
    url: name => `jdbc:mysql://localhost:3306/${name}`,
  },
  {
    key: 'mariadb',
    text: 'MariaDB',
    Icon: SiMariadb,
    color: '#C0765A',
    drivers: ['org.mariadb.jdbc:mariadb-java-client'],
    versions: ['12.3', '11.8', '11.4', '10.11'],
    url: name => `jdbc:mariadb://localhost:3306/${name}`,
  },
  {
    key: 'oracle',
    text: 'Oracle',
    Icon: GrOracle,
    color: '#f80000',
    drivers: ['com.oracle.database.jdbc:ojdbc11'],
    versions: ['23', '21'],
    // The name that Oracle's free edition gives its first database
    url: (_, version) =>
      `jdbc:oracle:thin:@localhost:1521/«${
        version === '21' ? 'XEPDB1' : 'FREEPDB1'
      }»`,
  },
  {
    key: 'sqlserver',
    text: 'SQL Server',
    Icon: BiLogoMicrosoft,
    color: '#00a1f1',
    drivers: ['com.microsoft.sqlserver:mssql-jdbc'],
    versions: ['2025', '2022', '2019', '2017'],
    username: 'sa',
    url: name =>
      `jdbc:sqlserver://localhost:1433;databaseName=${name};trustServerCertificate=true`,
  },
  {
    key: 'sqlite',
    text: 'SQLite',
    Icon: SiSqlite,
    color: '#00a1f1',
    drivers: [
      'org.xerial:sqlite-jdbc',
      'org.hibernate.orm:hibernate-community-dialects',
    ],
    url: name => `jdbc:sqlite:${name}.db`,
    isFile: true,
  },
]

// It can also be next to one of the others, with some of the entities.
export const mongodb = {
  key: 'data-mongodb',
  text: 'MongoDB',
  Icon: SiMongodb,
  color: '#47a248',
  drivers: ['org.springframework.boot:spring-boot-starter-data-mongodb'],
  versions: ['9.0', '8.3', '8.0', '7.0'],
  url: name => `mongodb://localhost:27017/${name}`,
}

// Drivers that are only offered as a dependency, on the Project tab.
export const otherDrivers = {
  h2: 'H2',
  hsql: 'HyperSQL',
  derby: 'Derby',
  db2: 'Db2',
}

// Where the project keeps records that were read. The keys are the ids of the
// dependencies on the server, which uses the first one if both are there.
export const caches = [
  {
    key: 'cache-redis',
    text: 'Redis',
    Icon: SiRedis,
    color: '#ff4438',
    libraries: ['org.hibernate.orm:hibernate-jcache', 'org.redisson:redisson'],
    note: 'Records that were read stay in Redis, which several copies of the project can share. Start Redis before the project.',
  },
  {
    key: 'cache-caffeine',
    text: 'Caffeine',
    Icon: LuCoffee,
    color: '#a9713f',
    libraries: [
      'org.hibernate.orm:hibernate-jcache',
      'com.github.ben-manes.caffeine:jcache',
    ],
    note: 'Records that were read stay in the memory of the project. If you run several copies at once, choose Redis, because each copy would have a cache of its own.',
  },
]

export const getCache = ({ dependencies = [] }) =>
  caches.find(({ key }) => dependencies.includes(key))

export const hasSql = dependencies =>
  [...databases.map(({ key }) => key), ...Object.keys(otherDrivers)].some(id =>
    dependencies.includes(id)
  )

export const hasMongo = ({ dependencies = [] }) =>
  dependencies.includes(mongodb.key)

// Then it has all the entities. JPA can also be there without a driver, which
// someone adds later.
export const isMongoAlone = values =>
  hasMongo(values) &&
  !hasSql(values.dependencies) &&
  !values.dependencies.includes('data-jpa')

export const isInMongo = ({ database }, values) =>
  isMongoAlone(values) || (hasMongo(values) && database === 'MONGODB')

// Then an SQL database would have nothing to store, so there can't be one.
export const isSqlOff = values => {
  const named = get(values, 'domainClassDescriptions', []).filter(
    ({ className }) => className
  )
  return named.length > 0 && named.every(entity => isInMongo(entity, values))
}

export const needsSql = id =>
  id === 'data-jpa' || hasSql([id]) || !!getCache({ dependencies: [id] })

// The choice of an SQL database is kept while it is off, but not used.
export const withoutUnusedSql = values =>
  isSqlOff(values) && values.dependencies.some(needsSql)
    ? {
        ...values,
        dependencies: values.dependencies.filter(id => !needsSql(id)),
      }
    : values

// How the project keeps two changes of the same record apart. The choice is
// kept while there is no database that can do it, but not used.
export const getLocking = values => {
  const { dependencies = [], locking } = values
  const isPossible =
    hasSql(dependencies) || (hasMongo(values) && locking === 'OPTIMISTIC')
  return (isPossible && locking) || 'NONE'
}

// Whether tables can have a sequence, which counts up their ids
export const hasSequences = ({ dependencies = [] }) =>
  hasSql(dependencies) &&
  !['mysql', 'sqlite'].some(id => dependencies.includes(id))

// The choice is kept while the database can't do it, but not used.
export const getIdStrategy = values => {
  const { dependencies = [], idStrategy } = values
  const isPossible =
    idStrategy === 'SEQUENCE' ? hasSequences(values) : hasSql(dependencies)
  return (isPossible && idStrategy) || 'AUTO'
}

// The databases that the Terraform files of the server can set up. The choice
// of a cloud is kept while there is another one, but not used.
export const hasCloudDatabase = values =>
  !hasMongo(values) &&
  ['postgresql', 'mysql', 'mariadb'].some(id =>
    get(values, 'dependencies', []).includes(id)
  )

export const getCloud = values =>
  (hasCloudDatabase(values) && values.cloud) || 'NONE'

export const getDatabase = ({ dependencies = [] }) =>
  databases.find(({ key }) => dependencies.includes(key))

// The choice is kept while there is another database, but not used. SQLite has
// no versions to choose from, because its driver brings the database along.
const findVersion = (database, version) => {
  const versions = get(database, 'versions', [])
  return versions.includes(version) ? version : versions[0]
}

export const getDatabaseVersion = values =>
  findVersion(getDatabase(values), values.databaseVersion)

export const getMongodbVersion = values =>
  findVersion(hasMongo(values) ? mongodb : null, values.mongodbVersion)

export default databases

import { BiLogoMicrosoft } from 'react-icons/bi'
import { GrMysql, GrOracle } from 'react-icons/gr'
import { LuCoffee } from 'react-icons/lu'
import { SiMariadb, SiPostgresql, SiRedis, SiSqlite } from 'react-icons/si'

// The keys are the ids of the drivers on the server. `url` is where one that
// runs on your own computer is found by default.
const databases = [
  {
    key: 'postgresql',
    text: 'PostgreSQL',
    Icon: SiPostgresql,
    color: '#008bb9',
    drivers: ['org.postgresql:postgresql'],
    url: name => `jdbc:postgresql://localhost:5432/${name}`,
  },
  {
    key: 'mysql',
    text: 'MySQL',
    Icon: GrMysql,
    color: '#00758F',
    drivers: ['com.mysql:mysql-connector-j'],
    url: name => `jdbc:mysql://localhost:3306/${name}`,
  },
  {
    key: 'mariadb',
    text: 'MariaDB',
    Icon: SiMariadb,
    color: '#C0765A',
    drivers: ['org.mariadb.jdbc:mariadb-java-client'],
    url: name => `jdbc:mariadb://localhost:3306/${name}`,
  },
  {
    key: 'oracle',
    text: 'Oracle',
    Icon: GrOracle,
    color: '#f80000',
    drivers: ['com.oracle.database.jdbc:ojdbc11'],
    // The name that Oracle's free edition gives its first database
    url: () => 'jdbc:oracle:thin:@localhost:1521/«FREEPDB1»',
  },
  {
    key: 'sqlserver',
    text: 'SQL Server',
    Icon: BiLogoMicrosoft,
    color: '#00a1f1',
    drivers: ['com.microsoft.sqlserver:mssql-jdbc'],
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

// How the project keeps two changes of the same record apart. The choice is
// kept while there is no database, but not used.
export const getLocking = ({ dependencies = [], locking }) =>
  (hasSql(dependencies) && locking) || 'NONE'

// The databases that the Terraform files of the server can set up. The choice
// of a cloud is kept while there is another one, but not used.
export const hasCloudDatabase = ({ dependencies = [] }) =>
  ['postgresql', 'mysql', 'mariadb'].some(id => dependencies.includes(id))

export const getCloud = values =>
  (hasCloudDatabase(values) && values.cloud) || 'NONE'

export default databases

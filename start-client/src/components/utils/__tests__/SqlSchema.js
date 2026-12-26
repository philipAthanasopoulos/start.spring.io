import parseSchema, { readText } from '../SqlSchema'
import findProblems from '../../common/builder/problems'

const signs = {
  ONE_TO_ONE: '1-1',
  ONE_TO_MANY: '1-n',
  MANY_TO_MANY: 'n-n',
}

// Short, like { Book: 'id* Long, isbn! String' } and ['Author 1-n Book'], with
// a * for the primary key and a ! for what is unique. What
// comes out must always be fine for the form.
const read = sql => {
  const schema = parseSchema(sql)
  expect(findProblems(schema).count).toBe(0)
  return {
    ...schema,
    entities: Object.fromEntries(
      schema.domainClassDescriptions.map(({ className, fields }) => [
        className,
        fields
          .map(
            ({ fieldName, primaryKey, unique, classType }) =>
              `${fieldName}${primaryKey ? '*' : ''}${
                unique ? '!' : ''
              } ${classType.split('.').pop()}`
          )
          .join(', '),
      ])
    ),
    links: schema.associationDescriptions.map(
      ({ firstClassName, assotiationType, secondClassName }) =>
        `${firstClassName} ${signs[assotiationType]} ${secondClassName}`
    ),
  }
}

const types = (sql, start = '') =>
  read(`${start}CREATE TABLE things (id bigint PRIMARY KEY, ${sql})`)
    .entities.Thing.replace('id* Long, ', '')
    .split(', ')

describe('parseSchema', () => {
  it('should read tables and their foreign keys', () => {
    const { entities, links, leftOut, newKeys, plainLinks, isByName } = read(`
      -- CREATE TABLE comments (id int);
      CREATE TABLE IF NOT EXISTS public.authors (
        id BIGSERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL DEFAULT 'x, y); CREATE TABLE no (id int',
        "bornOn" DATE CHECK ("bornOn" > '1900-01-01')
      );
      CREATE TABLE books (
        id BIGSERIAL,
        title TEXT NOT NULL,
        price NUMERIC(10, 2),
        author_id BIGINT NOT NULL REFERENCES authors (id) ON DELETE CASCADE,
        CONSTRAINT books_pkey PRIMARY KEY (id)
      );
      INSERT INTO books VALUES (1, 'create table wrong (id int);', 9.99, 1);
    `)
    expect(entities).toEqual({
      Author: 'id* Long, fullName String, bornOn LocalDate',
      Book: 'id* Long, title String, price BigDecimal',
    })
    expect(links).toEqual(['Author 1-n Book'])
    expect([leftOut, newKeys, plainLinks]).toEqual([[], [], []])
    expect(isByName).toBe(false)
  })

  it('should read a dump of PostgreSQL', () => {
    const { entities, links } = read(`
      CREATE FUNCTION public.f() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN CREATE TABLE inside (id int); END; $$;
      CREATE TYPE public.mood AS ENUM ('sad', 'ok');
      CREATE DOMAIN public.year AS integer CHECK (VALUE > 1900);
      CREATE TABLE public.users (
        user_id integer DEFAULT nextval('public.s'::regclass) NOT NULL,
        mood public.mood DEFAULT 'ok'::public.mood,
        since public.year,
        seen timestamp with time zone DEFAULT now() NOT NULL
      );
      CREATE TABLE public.visits (
        visit_id integer NOT NULL, day date NOT NULL, user_id integer
      ) PARTITION BY RANGE (day);
      CREATE TABLE public.visits_2024 (
        visit_id integer NOT NULL, day date NOT NULL, user_id integer
      );
      CREATE TABLE public.visits_2025 PARTITION OF public.visits
        FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
      ALTER TABLE ONLY public.visits ATTACH PARTITION public.visits_2024
        FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');
COPY public.users (user_id, mood) FROM stdin;
1	CREATE TABLE row (id int);
\\.
      ALTER TABLE ONLY public.users
        ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);
      ALTER TABLE ONLY public.visits
        ADD CONSTRAINT visits_pkey PRIMARY KEY (visit_id, day);
      ALTER TABLE ONLY public.visits_2024 ADD CONSTRAINT visits_user_fkey
        FOREIGN KEY (user_id) REFERENCES public.users(user_id);
    `)
    expect(entities).toEqual({
      User: 'userId* Integer, mood String, since Integer, seen Instant',
      Visit: 'visitId* Integer, day LocalDate',
    })
    expect(links).toEqual(['User 1-n Visit'])
  })

  it('should read exports of phpMyAdmin and MySQL', () => {
    const { entities, links } = read(`
      -- phpMyAdmin SQL Dump
      CREATE TABLE \`tbl_orders\` (
        \`id\` int(10) UNSIGNED NOT NULL,
        \`key\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'it\\'s, (one)',
        \`paid\` tinyint(1) NOT NULL DEFAULT '0',
        \`customer\` int(11) DEFAULT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='orders;';
      CREATE TABLE \`customers\` (
        \`id\` int(11) NOT NULL AUTO_INCREMENT,
        \`email\` varchar(255) NOT NULL,
        \`status\` enum('new','old') DEFAULT 'new',
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`email\` (\`email\`(100)),
        KEY \`status\` (\`status\`) USING BTREE,
        FULLTEXT KEY \`words\` (\`email\`)
      ) ENGINE=InnoDB;
DELIMITER ;;
      CREATE TRIGGER t BEFORE INSERT ON customers FOR EACH ROW BEGIN
        CREATE TABLE inside (id int); END;;
DELIMITER ;
      /*!50001 CREATE VIEW \`v\` AS SELECT 1 AS \`id\`*/;
      ALTER TABLE \`tbl_orders\`
        ADD PRIMARY KEY (\`id\`),
        ADD KEY \`customer\` (\`customer\`);
      ALTER TABLE \`tbl_orders\`
        MODIFY \`id\` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;
      ALTER TABLE \`tbl_orders\`
        ADD CONSTRAINT \`fk\` FOREIGN KEY (\`customer\`)
        REFERENCES \`customers\` (\`id\`) ON DELETE SET NULL;
    `)
    expect(entities).toEqual({
      Order: 'id* Long, key String, paid Boolean',
      Customer: 'id* Integer, email! String, status String',
    })
    expect(links).toEqual(['Customer 1-n Order'])
  })

  it('should read scripts of SQL Server', () => {
    const { entities, links, leftOut } = read(`
SET ANSI_NULLS ON
GO
CREATE TABLE [dbo].[Order Details](
	[Order Detail ID] [int] IDENTITY(1,1) NOT NULL,
	[Quantity] [smallint] NOT NULL CONSTRAINT [DF_Quantity] DEFAULT ((1)),
	[UnitPrice] [decimal](18, 2) NULL,
	[Total]  AS ([Quantity]*[UnitPrice]),
	[Changed] [timestamp] NOT NULL,
	[OrderID] [int] NOT NULL,
 CONSTRAINT [PK_OrderDetails] PRIMARY KEY CLUSTERED
(
	[Order Detail ID] ASC
)WITH (PAD_INDEX = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
CREATE TABLE [dbo].[Orders](
	[OrderID] [int] IDENTITY(1,1) NOT NULL PRIMARY KEY,
	[Placed] [datetime2](7) NOT NULL
)
CREATE TABLE #temporary (id int)
GO
ALTER TABLE [dbo].[Order Details]  WITH CHECK ADD  CONSTRAINT [FK_Order]
FOREIGN KEY([OrderID]) REFERENCES [dbo].[Orders] ([OrderID])
GO
ALTER TABLE [dbo].[Order Details] CHECK CONSTRAINT [FK_Order]
GO
    `)
    expect(entities).toEqual({
      OrderDetail:
        'orderDetailId* Integer, quantity Short, unitPrice BigDecimal',
      Order: 'orderId* Integer, placed LocalDateTime',
    })
    expect(links).toEqual(['Order 1-n OrderDetail'])
    expect(leftOut).toEqual([
      'Order Details.Total (computed)',
      'Order Details.Changed (timestamp)',
    ])
  })

  it('should read scripts of Oracle', () => {
    const { entities, links } = read(`
      GRANT CREATE TABLE TO shop;
      CREATE TABLE "SHOP"."AUTHORS" (
        "ID" NUMBER GENERATED BY DEFAULT AS IDENTITY,
        "NAME" VARCHAR2(200 CHAR) NOT NULL ENABLE,
        "ACTIVE" NUMBER(1,0) DEFAULT 1,
        "PAGES" NUMBER(6,0)
      ) SEGMENT CREATION IMMEDIATE TABLESPACE "USERS"
      /
      CREATE TABLE BOOKS (ISBN VARCHAR2(13), AUTHOR_ID NUMBER, BIO CLOB)
      /
      ALTER TABLE BOOKS ADD (
        CONSTRAINT PK_BOOKS PRIMARY KEY (ISBN),
        CONSTRAINT FK_AUTHORS FOREIGN KEY (AUTHOR_ID) REFERENCES AUTHORS (ID)
      );
      ALTER TABLE "SHOP"."AUTHORS" ADD PRIMARY KEY ("ID") ENABLE;
    `)
    expect(entities).toEqual({
      Author: 'id* Long, name String, active Boolean, pages Integer',
      Book: 'isbn* String, bio String',
    })
    expect(links).toEqual(['Author 1-n Book'])
  })

  it('should read what H2 and Hibernate write', () => {
    const { entities, links, leftOutTables } = read(`
      CREATE CACHED TABLE "PUBLIC"."AUTHORS"(
        "ID" BIGINT GENERATED BY DEFAULT AS IDENTITY(START WITH 1) NOT NULL,
        "NAME" CHARACTER VARYING(255)
      );
      ALTER TABLE "PUBLIC"."AUTHORS" ADD CONSTRAINT "PUBLIC"."CONSTRAINT_1"
        PRIMARY KEY("ID");
      -- 1 +/- SELECT COUNT(*) FROM PUBLIC.AUTHORS;
      create table books (pages integer not null, author_id bigint,
        id bigint not null, title varchar(255), primary key (id));
      create table tags (id bigint not null, name varchar(255), primary key (id));
      create table books_tags (book_id bigint not null, tag_id bigint not null);
      create table books_seq (next_val bigint);
      create sequence tags_seq start with 1 increment by 50;
      alter table if exists books add constraint FK1 foreign key (author_id)
        references authors;
      alter table if exists books_tags add constraint FK2 foreign key (tag_id)
        references tags;
      alter table if exists books_tags add constraint FK3 foreign key (book_id)
        references books;
    `)
    expect(entities).toEqual({
      Author: 'id* Long, name String',
      Book: 'pages Integer, id* Long, title String',
      Tag: 'id* Long, name String',
    })
    expect(links).toEqual(['Author 1-n Book', 'Tag n-n Book'])
    expect(leftOutTables).toEqual(['books_seq'])
  })

  it('should turn unique foreign keys into one-to-one', () => {
    const users = 'CREATE TABLE users (id int PRIMARY KEY);'
    ;[
      'CREATE TABLE cards (id int PRIMARY KEY, user_id int UNIQUE REFERENCES users)',
      'CREATE TABLE cards (id int PRIMARY KEY, user_id int REFERENCES users, UNIQUE (user_id))',
      'CREATE TABLE cards (id int PRIMARY KEY, user_id int REFERENCES users); CREATE UNIQUE INDEX one ON cards (user_id)',
    ].forEach(sql =>
      expect(read(`${users}${sql}`).links).toEqual(['Card 1-1 User'])
    )
    // Not for every row
    expect(
      read(`${users}
        CREATE TABLE cards (id int PRIMARY KEY, user_id int REFERENCES users);
        CREATE UNIQUE INDEX one ON cards (user_id) WHERE active;`).links
    ).toEqual(['User 1-n Card'])
  })

  it('should find the unique columns', () => {
    const { entities } = read(`
      CREATE TABLE users (
        id int PRIMARY KEY, email text UNIQUE, phone text, code text, city text,
        zip text, nick text, UNIQUE KEY uk_phone (phone), UNIQUE (city, zip), UNIQUE (id));
      CREATE UNIQUE INDEX codes ON users (code);
      CREATE UNIQUE INDEX nicks ON users (nick) WHERE nick <> '';`)
    expect(entities.User).toBe(
      'id* Integer, email! String, phone! String, code! String, city String, zip String, nick String'
    )
  })

  it('should turn tables between two others into many-to-many', () => {
    const start = `CREATE TABLE books (id int PRIMARY KEY);
      CREATE TABLE tags (id int PRIMARY KEY);`
    const pair = 'book_id int REFERENCES books, tag_id int REFERENCES tags'
    ;[
      `CREATE TABLE book_tags (${pair}, PRIMARY KEY (book_id, tag_id))`,
      `CREATE TABLE book_tags (${pair})`,
      `CREATE TABLE book_tags (id int PRIMARY KEY, ${pair}, UNIQUE (tag_id, book_id))`,
    ].forEach(sql => {
      const { entities, links } = read(`${start}${sql}`)
      expect(Object.keys(entities)).toEqual(['Book', 'Tag'])
      expect(links).toEqual(['Book n-n Tag'])
    })
    // It says more than which rows belong together, so it is an entity.
    const { entities, links, newKeys } = read(
      `${start}CREATE TABLE book_tags (${pair}, since date, PRIMARY KEY (book_id, tag_id))`
    )
    expect(entities.BookTag).toBe('id* Long, since LocalDate')
    expect(links).toEqual(['Book 1-n BookTag', 'Tag 1-n BookTag'])
    expect(newKeys).toEqual(['BookTag'])
  })

  it('should keep a second link between the same tables as a field', () => {
    const { entities, links, plainLinks } = read(`
      CREATE TABLE matches (id int PRIMARY KEY, guest_team_id int,
        team_id int, FOREIGN KEY (guest_team_id) REFERENCES teams (id),
        FOREIGN KEY (team_id) REFERENCES teams (id));
      CREATE TABLE teams (id int PRIMARY KEY, parent_id int REFERENCES teams)`)
    expect(links).toEqual(['Team 1-n Match', 'Team 1-n Team'])
    expect(entities).toEqual({
      Match: 'id* Integer, guestTeamId Integer',
      Team: 'id* Integer',
    })
    expect(plainLinks).toEqual(['Match.guestTeamId'])
  })

  it('should link by name when there are no foreign keys', () => {
    const { links, isByName } = read(`
      CREATE TABLE Customer (CustomerId int PRIMARY KEY);
      CREATE TABLE Invoice (InvoiceId int PRIMARY KEY, CustomerId int, paid_id int)
    `)
    expect(links).toEqual(['Customer 1-n Invoice'])
    expect(isByName).toBe(true)
  })

  it('should give every entity one key', () => {
    const { entities, newKeys } = read(`
      CREATE TABLE events (id bigint, day date, PRIMARY KEY (id, day));
      CREATE TABLE prices (shop int, product int, PRIMARY KEY (shop, product));
      CREATE TABLE logs (line text);
      CREATE TABLE files (id bytea PRIMARY KEY, name text);`)
    expect(entities).toEqual({
      Event: 'id* Long, day LocalDate',
      Price: 'id* Long, shop Integer, product Integer',
      Log: 'id* Long, line String',
      File: 'id* Long, name String',
    })
    expect(newKeys).toEqual(['Price', 'Log', 'File'])
  })

  it('should know the types of all databases', () => {
    expect(
      types(`a tinyint(1), b bit, c boolean, d number(1), e tinyint, f int2,
        g smallint, h int(11) unsigned, i mediumint, j year, k serial, l int8,
        m number(19,0), n numeric(20,0), o decimal(10,2), p money, q real,
        r double precision, s float(24), t binary_double`).map(
        field => field.split(' ')[1]
      )
    ).toEqual(
      [
        'Boolean Boolean Boolean Boolean Short Short',
        'Short Long Integer Integer Integer Long',
        'Long BigInteger BigDecimal BigDecimal Double',
        'Double Double Double',
      ]
        .join(' ')
        .split(' ')
    )
    expect(
      types(`a date, b time, c timestamp, d timestamp(6) with time zone,
        e timestamp without time zone, f datetime, g datetimeoffset, h uuid,
        i uniqueidentifier, j binary(16), k character varying(20), l nvarchar(max),
        m clob, n json, o jsonb, p enum('a', 'b'), q national character(2),
        r citext, s inet, t`).map(field => field.split(' ')[1])
    ).toEqual(
      [
        'LocalDate LocalTime LocalDateTime Instant LocalDateTime LocalDateTime',
        'Instant UUID UUID UUID String String String String String String',
        'String String String String',
      ]
        .join(' ')
        .split(' ')
    )
    const { entities, leftOut } = read(`CREATE TABLE files (id int PRIMARY KEY,
      a blob, b bytea, c text[], d integer ARRAY, e geometry(Point, 4326),
      f varbinary(max), g tsvector)`)
    expect(entities).toEqual({ File: 'id* Integer' })
    expect(leftOut).toEqual([
      'files.a (blob)',
      'files.b (bytea)',
      'files.c (text[])',
      'files.d (integer array)',
      'files.e (geometry)',
      'files.f (varbinary)',
      'files.g (tsvector)',
    ])
  })

  it('should find names that work in Java', () => {
    const { entities } = read(`
      CREATE TABLE "2fa codes" (id int PRIMARY KEY, "class" text, "2nd" text);
      CREATE TABLE tables (id int PRIMARY KEY, "first-name" text, firstName text);
      CREATE TABLE a.users (id int PRIMARY KEY);
      CREATE TABLE b.users (id int PRIMARY KEY);`)
    expect(entities).toEqual({
      Table2FaCode:
        'id* Integer, table2FaCodeClass String, table2FaCode2nd String',
      TableEntity: 'id* Integer, firstName String, firstName2 String',
      User: 'id* Integer',
      BUser: 'id* Integer',
    })
  })

  it('should leave out what is no table of the app', () => {
    const { entities, leftOutTables } = read(`
      CREATE TEMPORARY TABLE t (id int);
      CREATE TABLE flyway_schema_history (installed_rank int);
      CREATE TABLE copies AS SELECT * FROM books;
      CREATE VIEW v AS SELECT 1;
      CREATE INDEX i ON books (id);
      CREATE TABLE books (id int PRIMARY KEY)`)
    expect(entities).toEqual({ Book: 'id* Integer' })
    expect(leftOutTables).toEqual(['flyway_schema_history', 'copies'])
  })

  it('should find nothing in other files', () => {
    ;['', 'Hello, "world', 'SELECT 1;', 'create', 'create table', "'"].forEach(
      sql => expect(read(sql).domainClassDescriptions).toEqual([])
    )
  })
})

describe('readText', () => {
  const sql = "INSERT INTO cafés VALUES ('é')"
  const toBuffer = bytes => new Uint8Array(bytes).buffer

  it('should read all usual kinds of text', () => {
    const utf16 = Buffer.from(`\ufeff${sql}`, 'utf16le')
    expect(readText(toBuffer(utf16))).toBe(sql)
    expect(readText(toBuffer(Buffer.from(utf16).swap16()))).toBe(sql)
    expect(readText(toBuffer(Buffer.from(`\ufeff${sql}`)))).toBe(sql)
    expect(readText(toBuffer(Buffer.from(sql)))).toBe(sql)
    expect(readText(toBuffer(Buffer.from(sql, 'latin1')))).toBe(sql)
    expect(readText(toBuffer([]))).toBe('')
  })
})

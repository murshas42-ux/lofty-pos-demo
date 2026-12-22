var __defProp = Object.defineProperty;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// server/src/schema.ts
var exports_schema = {};
__export(exports_schema, {
  additionalOrders: () => additionalOrders,
  attendance: () => attendance,
  authSessions: () => authSessions,
  billIngredientUsage: () => billIngredientUsage,
  billLines: () => billLines,
  bills: () => bills,
  branchPresence: () => branchPresence,
  cashMovements: () => cashMovements,
  cashSummaries: () => cashSummaries,
  categories: () => categories,
  dailyBackups: () => dailyBackups,
  dailyInventoryLines: () => dailyInventoryLines,
  dailyInventorySheets: () => dailyInventorySheets,
  inventoryCatalog: () => inventoryCatalog,
  inventoryReceipts: () => inventoryReceipts,
  itemIngredients: () => itemIngredients,
  items: () => items,
  loginAttempts: () => loginAttempts,
  managerExpenses: () => managerExpenses,
  processedClientRefs: () => processedClientRefs,
  purchaseRequests: () => purchaseRequests,
  refunds: () => refunds,
  securityEvents: () => securityEvents,
  securityState: () => securityState,
  sentInventory: () => sentInventory,
  settings: () => settings,
  staff: () => staff,
  staffPunches: () => staffPunches,
  stockItems: () => stockItems,
  storeStockItems: () => storeStockItems,
  suppliers: () => suppliers,
  voidApprovals: () => voidApprovals,
  wasteLog: () => wasteLog
});

// server/main.ts
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/better-sqlite3/driver.js
import Client from "better-sqlite3";

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/logger.js
class ConsoleLogWriter {
  static [entityKind] = "ConsoleLogWriter";
  write(message) {
    console.log(message);
  }
}

class DefaultLogger {
  static [entityKind] = "DefaultLogger";
  writer;
  constructor(config) {
    this.writer = config?.writer ?? new ConsoleLogWriter;
  }
  logQuery(query, params) {
    const stringifiedParams = params.map((p) => {
      try {
        return JSON.stringify(p);
      } catch {
        return String(p);
      }
    });
    const paramsStr = stringifiedParams.length ? ` -- params: [${stringifiedParams.join(", ")}]` : "";
    this.writer.write(`Query: ${query}${paramsStr}`);
  }
}

class NoopLogger {
  static [entityKind] = "NoopLogger";
  logQuery() {}
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}
function getTableName(table) {
  return table[TableName];
}
function getTableUniqueName(table) {
  return `${table[Schema] ?? "public"}.${table[TableName]}`;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

class WithSubquery extends Subquery {
  static [entityKind] = "WithSubquery";
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/version.js
var version = "0.45.2";

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
function fillPlaceholders(params, values) {
  return params.map((p) => {
    if (is(p, Placeholder)) {
      if (!(p.name in values)) {
        throw new Error(`No value for placeholder "${p.name}" was provided`);
      }
      return values[p.name];
    }
    if (is(p, Param) && is(p.value, Placeholder)) {
      if (!(p.value.name in values)) {
        throw new Error(`No value for placeholder "${p.value.name}" was provided`);
      }
      return p.encoder.mapToDriverValue(values[p.value.name]);
    }
    return p;
  });
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/utils.js
function mapResultRow(columns, row, joinsNotNullableMap) {
  const nullifyMap = {};
  const result = columns.reduce((result2, { path, field }, columnIndex) => {
    let decoder;
    if (is(field, Column)) {
      decoder = field;
    } else if (is(field, SQL)) {
      decoder = field.decoder;
    } else if (is(field, Subquery)) {
      decoder = field._.sql.decoder;
    } else {
      decoder = field.sql.decoder;
    }
    let node = result2;
    for (const [pathChunkIndex, pathChunk] of path.entries()) {
      if (pathChunkIndex < path.length - 1) {
        if (!(pathChunk in node)) {
          node[pathChunk] = {};
        }
        node = node[pathChunk];
      } else {
        const rawValue = row[columnIndex];
        const value = node[pathChunk] = rawValue === null ? null : decoder.mapFromDriverValue(rawValue);
        if (joinsNotNullableMap && is(field, Column) && path.length === 2) {
          const objectName = path[0];
          if (!(objectName in nullifyMap)) {
            nullifyMap[objectName] = value === null ? getTableName(field.table) : false;
          } else if (typeof nullifyMap[objectName] === "string" && nullifyMap[objectName] !== getTableName(field.table)) {
            nullifyMap[objectName] = false;
          }
        }
      }
    }
    return result2;
  }, {});
  if (joinsNotNullableMap && Object.keys(nullifyMap).length > 0) {
    for (const [objectName, tableName] of Object.entries(nullifyMap)) {
      if (typeof tableName === "string" && !joinsNotNullableMap[tableName]) {
        result[objectName] = null;
      }
    }
  }
  return result;
}
function orderSelectedFields(fields, pathPrefix) {
  return Object.entries(fields).reduce((result, [name, field]) => {
    if (typeof name !== "string") {
      return result;
    }
    const newPath = pathPrefix ? [...pathPrefix, name] : [name];
    if (is(field, Column) || is(field, SQL) || is(field, SQL.Aliased) || is(field, Subquery)) {
      result.push({ path: newPath, field });
    } else if (is(field, Table)) {
      result.push(...orderSelectedFields(field[Table.Symbol.Columns], newPath));
    } else {
      result.push(...orderSelectedFields(field, newPath));
    }
    return result;
  }, []);
}
function haveSameKeys(left, right) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  for (const [index, key] of leftKeys.entries()) {
    if (key !== rightKeys[index]) {
      return false;
    }
  }
  return true;
}
function mapUpdateSet(table, values) {
  const entries = Object.entries(values).filter(([, value]) => value !== undefined).map(([key, value]) => {
    if (is(value, SQL) || is(value, Column)) {
      return [key, value];
    } else {
      return [key, new Param(value, table[Table.Symbol.Columns][key])];
    }
  });
  if (entries.length === 0) {
    throw new Error("No values to set");
  }
  return Object.fromEntries(entries);
}
function applyMixins(baseClass, extendedClasses) {
  for (const extendedClass of extendedClasses) {
    for (const name of Object.getOwnPropertyNames(extendedClass.prototype)) {
      if (name === "constructor")
        continue;
      Object.defineProperty(baseClass.prototype, name, Object.getOwnPropertyDescriptor(extendedClass.prototype, name) || /* @__PURE__ */ Object.create(null));
    }
  }
}
function getTableColumns(table) {
  return table[Table.Symbol.Columns];
}
function getTableLikeName(table) {
  return is(table, Subquery) ? table._.alias : is(table, View) ? table[ViewBaseConfig].name : is(table, SQL) ? undefined : table[Table.Symbol.IsAlias] ? table[Table.Symbol.Name] : table[Table.Symbol.BaseName];
}
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
function isConfig(data) {
  if (typeof data !== "object" || data === null)
    return false;
  if (data.constructor.name !== "Object")
    return false;
  if ("logger" in data) {
    const type = typeof data["logger"];
    if (type !== "boolean" && (type !== "object" || typeof data["logger"]["logQuery"] !== "function") && type !== "undefined")
      return false;
    return true;
  }
  if ("schema" in data) {
    const type = typeof data["schema"];
    if (type !== "object" && type !== "undefined")
      return false;
    return true;
  }
  if ("casing" in data) {
    const type = typeof data["casing"];
    if (type !== "string" && type !== "undefined")
      return false;
    return true;
  }
  if ("mode" in data) {
    if (data["mode"] !== "default" || data["mode"] !== "planetscale" || data["mode"] !== undefined)
      return false;
    return true;
  }
  if ("connection" in data) {
    const type = typeof data["connection"];
    if (type !== "string" && type !== "object" && type !== "undefined")
      return false;
    return true;
  }
  if ("client" in data) {
    const type = typeof data["client"];
    if (type !== "object" && type !== "function" && type !== "undefined")
      return false;
    return true;
  }
  if (Object.keys(data).length === 0)
    return true;
  return false;
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/pg-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:PgInlineForeignKeys");
var EnableRLS = Symbol.for("drizzle:EnableRLS");

class PgTable extends Table {
  static [entityKind] = "PgTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys,
    EnableRLS
  });
  [InlineForeignKeys] = [];
  [EnableRLS] = false;
  [Table.Symbol.ExtraConfigBuilder] = undefined;
  [Table.Symbol.ExtraConfigColumns] = {};
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/pg-core/primary-keys.js
class PrimaryKeyBuilder {
  static [entityKind] = "PgPrimaryKeyBuilder";
  columns;
  name;
  constructor(columns, name) {
    this.columns = columns;
    this.name = name;
  }
  build(table) {
    return new PrimaryKey(table, this.columns, this.name);
  }
}

class PrimaryKey {
  constructor(table, columns, name) {
    this.table = table;
    this.columns = columns;
    this.name = name;
  }
  static [entityKind] = "PgPrimaryKey";
  columns;
  name;
  getName() {
    return this.name ?? `${this.table[PgTable.Symbol.Name]}_${this.columns.map((column) => column.name).join("_")}_pk`;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
var ne = (left, right) => {
  return sql`${left} <> ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
function or(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" or ")),
    new StringChunk(")")
  ]);
}
function not(condition) {
  return sql`not ${condition}`;
}
var gt = (left, right) => {
  return sql`${left} > ${bindIfParam(right, left)}`;
};
var gte = (left, right) => {
  return sql`${left} >= ${bindIfParam(right, left)}`;
};
var lt = (left, right) => {
  return sql`${left} < ${bindIfParam(right, left)}`;
};
var lte = (left, right) => {
  return sql`${left} <= ${bindIfParam(right, left)}`;
};
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}
function notInArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`true`;
    }
    return sql`${column} not in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} not in ${bindIfParam(values, column)}`;
}
function isNull(value) {
  return sql`${value} is null`;
}
function isNotNull(value) {
  return sql`${value} is not null`;
}
function exists(subquery) {
  return sql`exists ${subquery}`;
}
function notExists(subquery) {
  return sql`not exists ${subquery}`;
}
function between(column, min, max) {
  return sql`${column} between ${bindIfParam(min, column)} and ${bindIfParam(max, column)}`;
}
function notBetween(column, min, max) {
  return sql`${column} not between ${bindIfParam(min, column)} and ${bindIfParam(max, column)}`;
}
function like(column, value) {
  return sql`${column} like ${value}`;
}
function notLike(column, value) {
  return sql`${column} not like ${value}`;
}
function ilike(column, value) {
  return sql`${column} ilike ${value}`;
}
function notIlike(column, value) {
  return sql`${column} not ilike ${value}`;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
function desc(column) {
  return sql`${column} desc`;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/relations.js
class Relation {
  constructor(sourceTable, referencedTable, relationName) {
    this.sourceTable = sourceTable;
    this.referencedTable = referencedTable;
    this.relationName = relationName;
    this.referencedTableName = referencedTable[Table.Symbol.Name];
  }
  static [entityKind] = "Relation";
  referencedTableName;
  fieldName;
}

class Relations {
  constructor(table, config) {
    this.table = table;
    this.config = config;
  }
  static [entityKind] = "Relations";
}

class One extends Relation {
  constructor(sourceTable, referencedTable, config, isNullable) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
    this.isNullable = isNullable;
  }
  static [entityKind] = "One";
  withFieldName(fieldName) {
    const relation = new One(this.sourceTable, this.referencedTable, this.config, this.isNullable);
    relation.fieldName = fieldName;
    return relation;
  }
}

class Many extends Relation {
  constructor(sourceTable, referencedTable, config) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
  }
  static [entityKind] = "Many";
  withFieldName(fieldName) {
    const relation = new Many(this.sourceTable, this.referencedTable, this.config);
    relation.fieldName = fieldName;
    return relation;
  }
}
function getOperators() {
  return {
    and,
    between,
    eq,
    exists,
    gt,
    gte,
    ilike,
    inArray,
    isNull,
    isNotNull,
    like,
    lt,
    lte,
    ne,
    not,
    notBetween,
    notExists,
    notLike,
    notIlike,
    notInArray,
    or,
    sql
  };
}
function getOrderByOperators() {
  return {
    sql,
    asc,
    desc
  };
}
function extractTablesRelationalConfig(schema, configHelpers) {
  if (Object.keys(schema).length === 1 && "default" in schema && !is(schema["default"], Table)) {
    schema = schema["default"];
  }
  const tableNamesMap = {};
  const relationsBuffer = {};
  const tablesConfig = {};
  for (const [key, value] of Object.entries(schema)) {
    if (is(value, Table)) {
      const dbName = getTableUniqueName(value);
      const bufferedRelations = relationsBuffer[dbName];
      tableNamesMap[dbName] = key;
      tablesConfig[key] = {
        tsName: key,
        dbName: value[Table.Symbol.Name],
        schema: value[Table.Symbol.Schema],
        columns: value[Table.Symbol.Columns],
        relations: bufferedRelations?.relations ?? {},
        primaryKey: bufferedRelations?.primaryKey ?? []
      };
      for (const column of Object.values(value[Table.Symbol.Columns])) {
        if (column.primary) {
          tablesConfig[key].primaryKey.push(column);
        }
      }
      const extraConfig = value[Table.Symbol.ExtraConfigBuilder]?.(value[Table.Symbol.ExtraConfigColumns]);
      if (extraConfig) {
        for (const configEntry of Object.values(extraConfig)) {
          if (is(configEntry, PrimaryKeyBuilder)) {
            tablesConfig[key].primaryKey.push(...configEntry.columns);
          }
        }
      }
    } else if (is(value, Relations)) {
      const dbName = getTableUniqueName(value.table);
      const tableName = tableNamesMap[dbName];
      const relations2 = value.config(configHelpers(value.table));
      let primaryKey;
      for (const [relationName, relation] of Object.entries(relations2)) {
        if (tableName) {
          const tableConfig = tablesConfig[tableName];
          tableConfig.relations[relationName] = relation;
          if (primaryKey) {
            tableConfig.primaryKey.push(...primaryKey);
          }
        } else {
          if (!(dbName in relationsBuffer)) {
            relationsBuffer[dbName] = {
              relations: {},
              primaryKey
            };
          }
          relationsBuffer[dbName].relations[relationName] = relation;
        }
      }
    }
  }
  return { tables: tablesConfig, tableNamesMap };
}
function createOne(sourceTable) {
  return function one(table, config) {
    return new One(sourceTable, table, config, config?.fields.reduce((res, f) => res && f.notNull, true) ?? false);
  };
}
function createMany(sourceTable) {
  return function many(referencedTable, config) {
    return new Many(sourceTable, referencedTable, config);
  };
}
function normalizeRelation(schema, tableNamesMap, relation) {
  if (is(relation, One) && relation.config) {
    return {
      fields: relation.config.fields,
      references: relation.config.references
    };
  }
  const referencedTableTsName = tableNamesMap[getTableUniqueName(relation.referencedTable)];
  if (!referencedTableTsName) {
    throw new Error(`Table "${relation.referencedTable[Table.Symbol.Name]}" not found in schema`);
  }
  const referencedTableConfig = schema[referencedTableTsName];
  if (!referencedTableConfig) {
    throw new Error(`Table "${referencedTableTsName}" not found in schema`);
  }
  const sourceTable = relation.sourceTable;
  const sourceTableTsName = tableNamesMap[getTableUniqueName(sourceTable)];
  if (!sourceTableTsName) {
    throw new Error(`Table "${sourceTable[Table.Symbol.Name]}" not found in schema`);
  }
  const reverseRelations = [];
  for (const referencedTableRelation of Object.values(referencedTableConfig.relations)) {
    if (relation.relationName && relation !== referencedTableRelation && referencedTableRelation.relationName === relation.relationName || !relation.relationName && referencedTableRelation.referencedTable === relation.sourceTable) {
      reverseRelations.push(referencedTableRelation);
    }
  }
  if (reverseRelations.length > 1) {
    throw relation.relationName ? new Error(`There are multiple relations with name "${relation.relationName}" in table "${referencedTableTsName}"`) : new Error(`There are multiple relations between "${referencedTableTsName}" and "${relation.sourceTable[Table.Symbol.Name]}". Please specify relation name`);
  }
  if (reverseRelations[0] && is(reverseRelations[0], One) && reverseRelations[0].config) {
    return {
      fields: reverseRelations[0].config.references,
      references: reverseRelations[0].config.fields
    };
  }
  throw new Error(`There is not enough information to infer relation "${sourceTableTsName}.${relation.fieldName}"`);
}
function createTableRelationsHelpers(sourceTable) {
  return {
    one: createOne(sourceTable),
    many: createMany(sourceTable)
  };
}
function mapRelationalRow(tablesConfig, tableConfig, row, buildQueryResultSelection, mapColumnValue = (value) => value) {
  const result = {};
  for (const [
    selectionItemIndex,
    selectionItem
  ] of buildQueryResultSelection.entries()) {
    if (selectionItem.isJson) {
      const relation = tableConfig.relations[selectionItem.tsKey];
      const rawSubRows = row[selectionItemIndex];
      const subRows = typeof rawSubRows === "string" ? JSON.parse(rawSubRows) : rawSubRows;
      result[selectionItem.tsKey] = is(relation, One) ? subRows && mapRelationalRow(tablesConfig, tablesConfig[selectionItem.relationTableTsKey], subRows, selectionItem.selection, mapColumnValue) : subRows.map((subRow) => mapRelationalRow(tablesConfig, tablesConfig[selectionItem.relationTableTsKey], subRow, selectionItem.selection, mapColumnValue));
    } else {
      const value = mapColumnValue(row[selectionItemIndex]);
      const field = selectionItem.field;
      let decoder;
      if (is(field, Column)) {
        decoder = field;
      } else if (is(field, SQL)) {
        decoder = field.decoder;
      } else {
        decoder = field.sql.decoder;
      }
      result[selectionItem.tsKey] = value === null ? null : decoder.mapFromDriverValue(value);
    }
  }
  return result;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/alias.js
class ColumnAliasProxyHandler {
  constructor(table) {
    this.table = table;
  }
  static [entityKind] = "ColumnAliasProxyHandler";
  get(columnObj, prop) {
    if (prop === "table") {
      return this.table;
    }
    return columnObj[prop];
  }
}

class TableAliasProxyHandler {
  constructor(alias, replaceOriginalName) {
    this.alias = alias;
    this.replaceOriginalName = replaceOriginalName;
  }
  static [entityKind] = "TableAliasProxyHandler";
  get(target, prop) {
    if (prop === Table.Symbol.IsAlias) {
      return true;
    }
    if (prop === Table.Symbol.Name) {
      return this.alias;
    }
    if (this.replaceOriginalName && prop === Table.Symbol.OriginalName) {
      return this.alias;
    }
    if (prop === ViewBaseConfig) {
      return {
        ...target[ViewBaseConfig],
        name: this.alias,
        isAlias: true
      };
    }
    if (prop === Table.Symbol.Columns) {
      const columns = target[Table.Symbol.Columns];
      if (!columns) {
        return columns;
      }
      const proxiedColumns = {};
      Object.keys(columns).map((key) => {
        proxiedColumns[key] = new Proxy(columns[key], new ColumnAliasProxyHandler(new Proxy(target, this)));
      });
      return proxiedColumns;
    }
    const value = target[prop];
    if (is(value, Column)) {
      return new Proxy(value, new ColumnAliasProxyHandler(new Proxy(target, this)));
    }
    return value;
  }
}
function aliasedTable(table, tableAlias) {
  return new Proxy(table, new TableAliasProxyHandler(tableAlias, false));
}
function aliasedTableColumn(column, tableAlias) {
  return new Proxy(column, new ColumnAliasProxyHandler(new Proxy(column.table, new TableAliasProxyHandler(tableAlias, false))));
}
function mapColumnsInAliasedSQLToAlias(query, alias) {
  return new SQL.Aliased(mapColumnsInSQLToAlias(query.sql, alias), query.fieldAlias);
}
function mapColumnsInSQLToAlias(query, alias) {
  return sql.join(query.queryChunks.map((c) => {
    if (is(c, Column)) {
      return aliasedTableColumn(c, alias);
    }
    if (is(c, SQL)) {
      return mapColumnsInSQLToAlias(c, alias);
    }
    if (is(c, SQL.Aliased)) {
      return mapColumnsInAliasedSQLToAlias(c, alias);
    }
    return c;
  }));
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/selection-proxy.js
class SelectionProxyHandler {
  static [entityKind] = "SelectionProxyHandler";
  config;
  constructor(config) {
    this.config = { ...config };
  }
  get(subquery, prop) {
    if (prop === "_") {
      return {
        ...subquery["_"],
        selectedFields: new Proxy(subquery._.selectedFields, this)
      };
    }
    if (prop === ViewBaseConfig) {
      return {
        ...subquery[ViewBaseConfig],
        selectedFields: new Proxy(subquery[ViewBaseConfig].selectedFields, this)
      };
    }
    if (typeof prop === "symbol") {
      return subquery[prop];
    }
    const columns = is(subquery, Subquery) ? subquery._.selectedFields : is(subquery, View) ? subquery[ViewBaseConfig].selectedFields : subquery;
    const value = columns[prop];
    if (is(value, SQL.Aliased)) {
      if (this.config.sqlAliasedBehavior === "sql" && !value.isSelectionField) {
        return value.sql;
      }
      const newValue = value.clone();
      newValue.isSelectionField = true;
      return newValue;
    }
    if (is(value, SQL)) {
      if (this.config.sqlBehavior === "sql") {
        return value;
      }
      throw new Error(`You tried to reference "${prop}" field from a subquery, which is a raw SQL field, but it doesn't have an alias declared. Please add an alias to the field using ".as('alias')" method.`);
    }
    if (is(value, Column)) {
      if (this.config.alias) {
        return new Proxy(value, new ColumnAliasProxyHandler(new Proxy(value.table, new TableAliasProxyHandler(this.config.alias, this.config.replaceOriginalName ?? false))));
      }
      return value;
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }
    return new Proxy(value, new SelectionProxyHandler(this.config));
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/query-promise.js
class QueryPromise {
  static [entityKind] = "QueryPromise";
  [Symbol.toStringTag] = "QueryPromise";
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
  finally(onFinally) {
    return this.then((value) => {
      onFinally?.();
      return value;
    }, (reason) => {
      onFinally?.();
      throw reason;
    });
  }
  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer,
    numeric,
    real,
    text
  };
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys2 = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys: InlineForeignKeys2
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys2] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys2].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/utils.js
function extractUsedTable(table) {
  if (is(table, SQLiteTable)) {
    return [`${table[Table.Symbol.BaseName]}`];
  }
  if (is(table, Subquery)) {
    return table._.usedTables ?? [];
  }
  if (is(table, SQL)) {
    return table.usedTables ?? [];
  }
  return [];
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/delete.js
class SQLiteDeleteBase extends QueryPromise {
  constructor(table, session, dialect, withList) {
    super();
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.config = { table, withList };
  }
  static [entityKind] = "SQLiteDelete";
  config;
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  getSQL() {
    return this.dialect.buildDeleteQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "delete",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute(placeholderValues) {
    return this._prepare().execute(placeholderValues);
  }
  $dynamic() {
    return this;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/casing.js
function toSnakeCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.map((word) => word.toLowerCase()).join("_");
}
function toCamelCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.reduce((acc, word, i) => {
    const formattedWord = i === 0 ? word.toLowerCase() : `${word[0].toUpperCase()}${word.slice(1)}`;
    return acc + formattedWord;
  }, "");
}
function noopCase(input) {
  return input;
}

class CasingCache {
  static [entityKind] = "CasingCache";
  cache = {};
  cachedTables = {};
  convert;
  constructor(casing) {
    this.convert = casing === "snake_case" ? toSnakeCase : casing === "camelCase" ? toCamelCase : noopCase;
  }
  getColumnCasing(column) {
    if (!column.keyAsName)
      return column.name;
    const schema = column.table[Table.Symbol.Schema] ?? "public";
    const tableName = column.table[Table.Symbol.OriginalName];
    const key = `${schema}.${tableName}.${column.name}`;
    if (!this.cache[key]) {
      this.cacheTable(column.table);
    }
    return this.cache[key];
  }
  cacheTable(table) {
    const schema = table[Table.Symbol.Schema] ?? "public";
    const tableName = table[Table.Symbol.OriginalName];
    const tableKey = `${schema}.${tableName}`;
    if (!this.cachedTables[tableKey]) {
      for (const column of Object.values(table[Table.Symbol.Columns])) {
        const columnKey = `${tableKey}.${column.name}`;
        this.cache[columnKey] = this.convert(column.name);
      }
      this.cachedTables[tableKey] = true;
    }
  }
  clearCache() {
    this.cache = {};
    this.cachedTables = {};
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/errors.js
class DrizzleError extends Error {
  static [entityKind] = "DrizzleError";
  constructor({ message, cause }) {
    super(message);
    this.name = "DrizzleError";
    this.cause = cause;
  }
}

class DrizzleQueryError extends Error {
  constructor(query, params, cause) {
    super(`Failed query: ${query}
params: ${params}`);
    this.query = query;
    this.params = params;
    this.cause = cause;
    Error.captureStackTrace(this, DrizzleQueryError);
    if (cause)
      this.cause = cause;
  }
}

class TransactionRollbackError extends DrizzleError {
  static [entityKind] = "TransactionRollbackError";
  constructor() {
    super({ message: "Rollback" });
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/view-base.js
class SQLiteViewBase extends View {
  static [entityKind] = "SQLiteViewBase";
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/dialect.js
class SQLiteDialect {
  static [entityKind] = "SQLiteDialect";
  casing;
  constructor(config) {
    this.casing = new CasingCache(config?.casing);
  }
  escapeName(name) {
    return `"${name.replace(/"/g, '""')}"`;
  }
  escapeParam(_num) {
    return "?";
  }
  escapeString(str) {
    return `'${str.replace(/'/g, "''")}'`;
  }
  buildWithCTE(queries) {
    if (!queries?.length)
      return;
    const withSqlChunks = [sql`with `];
    for (const [i, w] of queries.entries()) {
      withSqlChunks.push(sql`${sql.identifier(w._.alias)} as (${w._.sql})`);
      if (i < queries.length - 1) {
        withSqlChunks.push(sql`, `);
      }
    }
    withSqlChunks.push(sql` `);
    return sql.join(withSqlChunks);
  }
  buildDeleteQuery({
    table,
    where,
    returning,
    withList,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const whereSql = where ? sql` where ${where}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}delete from ${table}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  buildUpdateSet(table, set) {
    const tableColumns = table[Table.Symbol.Columns];
    const columnNames = Object.keys(tableColumns).filter((colName) => set[colName] !== undefined || tableColumns[colName]?.onUpdateFn !== undefined);
    const setSize = columnNames.length;
    return sql.join(columnNames.flatMap((colName, i) => {
      const col = tableColumns[colName];
      const onUpdateFnResult = col.onUpdateFn?.();
      const value = set[colName] ?? (is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col));
      const res = sql`${sql.identifier(this.casing.getColumnCasing(col))} = ${value}`;
      if (i < setSize - 1) {
        return [res, sql.raw(", ")];
      }
      return [res];
    }));
  }
  buildUpdateQuery({
    table,
    set,
    where,
    returning,
    withList,
    joins,
    from,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const setSql = this.buildUpdateSet(table, set);
    const fromSql = from && sql.join([sql.raw(" from "), this.buildFromTable(from)]);
    const joinsSql = this.buildJoins(joins);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const whereSql = where ? sql` where ${where}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}update ${table} set ${setSql}${fromSql}${joinsSql}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  buildSelection(fields, { isSingleTable = false } = {}) {
    const columnsLen = fields.length;
    const chunks = fields.flatMap(({ field }, i) => {
      const chunk = [];
      if (is(field, SQL.Aliased) && field.isSelectionField) {
        chunk.push(sql.identifier(field.fieldAlias));
      } else if (is(field, SQL.Aliased) || is(field, SQL)) {
        const query = is(field, SQL.Aliased) ? field.sql : field;
        if (isSingleTable) {
          chunk.push(new SQL(query.queryChunks.map((c) => {
            if (is(c, Column)) {
              return sql.identifier(this.casing.getColumnCasing(c));
            }
            return c;
          })));
        } else {
          chunk.push(query);
        }
        if (is(field, SQL.Aliased)) {
          chunk.push(sql` as ${sql.identifier(field.fieldAlias)}`);
        }
      } else if (is(field, Column)) {
        const tableName = field.table[Table.Symbol.Name];
        if (field.columnType === "SQLiteNumericBigInt") {
          if (isSingleTable) {
            chunk.push(sql`cast(${sql.identifier(this.casing.getColumnCasing(field))} as text)`);
          } else {
            chunk.push(sql`cast(${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))} as text)`);
          }
        } else {
          if (isSingleTable) {
            chunk.push(sql.identifier(this.casing.getColumnCasing(field)));
          } else {
            chunk.push(sql`${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))}`);
          }
        }
      } else if (is(field, Subquery)) {
        const entries = Object.entries(field._.selectedFields);
        if (entries.length === 1) {
          const entry = entries[0][1];
          const fieldDecoder = is(entry, SQL) ? entry.decoder : is(entry, Column) ? { mapFromDriverValue: (v) => entry.mapFromDriverValue(v) } : entry.sql.decoder;
          if (fieldDecoder)
            field._.sql.decoder = fieldDecoder;
        }
        chunk.push(field);
      }
      if (i < columnsLen - 1) {
        chunk.push(sql`, `);
      }
      return chunk;
    });
    return sql.join(chunks);
  }
  buildJoins(joins) {
    if (!joins || joins.length === 0) {
      return;
    }
    const joinsArray = [];
    if (joins) {
      for (const [index, joinMeta] of joins.entries()) {
        if (index === 0) {
          joinsArray.push(sql` `);
        }
        const table = joinMeta.table;
        const onSql = joinMeta.on ? sql` on ${joinMeta.on}` : undefined;
        if (is(table, SQLiteTable)) {
          const tableName = table[SQLiteTable.Symbol.Name];
          const tableSchema = table[SQLiteTable.Symbol.Schema];
          const origTableName = table[SQLiteTable.Symbol.OriginalName];
          const alias = tableName === origTableName ? undefined : joinMeta.alias;
          joinsArray.push(sql`${sql.raw(joinMeta.joinType)} join ${tableSchema ? sql`${sql.identifier(tableSchema)}.` : undefined}${sql.identifier(origTableName)}${alias && sql` ${sql.identifier(alias)}`}${onSql}`);
        } else {
          joinsArray.push(sql`${sql.raw(joinMeta.joinType)} join ${table}${onSql}`);
        }
        if (index < joins.length - 1) {
          joinsArray.push(sql` `);
        }
      }
    }
    return sql.join(joinsArray);
  }
  buildLimit(limit) {
    return typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : undefined;
  }
  buildOrderBy(orderBy) {
    const orderByList = [];
    if (orderBy) {
      for (const [index, orderByValue] of orderBy.entries()) {
        orderByList.push(orderByValue);
        if (index < orderBy.length - 1) {
          orderByList.push(sql`, `);
        }
      }
    }
    return orderByList.length > 0 ? sql` order by ${sql.join(orderByList)}` : undefined;
  }
  buildFromTable(table) {
    if (is(table, Table) && table[Table.Symbol.IsAlias]) {
      return sql`${sql`${sql.identifier(table[Table.Symbol.Schema] ?? "")}.`.if(table[Table.Symbol.Schema])}${sql.identifier(table[Table.Symbol.OriginalName])} ${sql.identifier(table[Table.Symbol.Name])}`;
    }
    return table;
  }
  buildSelectQuery({
    withList,
    fields,
    fieldsFlat,
    where,
    having,
    table,
    joins,
    orderBy,
    groupBy,
    limit,
    offset,
    distinct,
    setOperators
  }) {
    const fieldsList = fieldsFlat ?? orderSelectedFields(fields);
    for (const f of fieldsList) {
      if (is(f.field, Column) && getTableName(f.field.table) !== (is(table, Subquery) ? table._.alias : is(table, SQLiteViewBase) ? table[ViewBaseConfig].name : is(table, SQL) ? undefined : getTableName(table)) && !((table2) => joins?.some(({ alias }) => alias === (table2[Table.Symbol.IsAlias] ? getTableName(table2) : table2[Table.Symbol.BaseName])))(f.field.table)) {
        const tableName = getTableName(f.field.table);
        throw new Error(`Your "${f.path.join("->")}" field references a column "${tableName}"."${f.field.name}", but the table "${tableName}" is not part of the query! Did you forget to join it?`);
      }
    }
    const isSingleTable = !joins || joins.length === 0;
    const withSql = this.buildWithCTE(withList);
    const distinctSql = distinct ? sql` distinct` : undefined;
    const selection = this.buildSelection(fieldsList, { isSingleTable });
    const tableSql = this.buildFromTable(table);
    const joinsSql = this.buildJoins(joins);
    const whereSql = where ? sql` where ${where}` : undefined;
    const havingSql = having ? sql` having ${having}` : undefined;
    const groupByList = [];
    if (groupBy) {
      for (const [index, groupByValue] of groupBy.entries()) {
        groupByList.push(groupByValue);
        if (index < groupBy.length - 1) {
          groupByList.push(sql`, `);
        }
      }
    }
    const groupBySql = groupByList.length > 0 ? sql` group by ${sql.join(groupByList)}` : undefined;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    const offsetSql = offset ? sql` offset ${offset}` : undefined;
    const finalQuery = sql`${withSql}select${distinctSql} ${selection} from ${tableSql}${joinsSql}${whereSql}${groupBySql}${havingSql}${orderBySql}${limitSql}${offsetSql}`;
    if (setOperators.length > 0) {
      return this.buildSetOperations(finalQuery, setOperators);
    }
    return finalQuery;
  }
  buildSetOperations(leftSelect, setOperators) {
    const [setOperator, ...rest] = setOperators;
    if (!setOperator) {
      throw new Error("Cannot pass undefined values to any set operator");
    }
    if (rest.length === 0) {
      return this.buildSetOperationQuery({ leftSelect, setOperator });
    }
    return this.buildSetOperations(this.buildSetOperationQuery({ leftSelect, setOperator }), rest);
  }
  buildSetOperationQuery({
    leftSelect,
    setOperator: { type, isAll, rightSelect, limit, orderBy, offset }
  }) {
    const leftChunk = sql`${leftSelect.getSQL()} `;
    const rightChunk = sql`${rightSelect.getSQL()}`;
    let orderBySql;
    if (orderBy && orderBy.length > 0) {
      const orderByValues = [];
      for (const singleOrderBy of orderBy) {
        if (is(singleOrderBy, SQLiteColumn)) {
          orderByValues.push(sql.identifier(singleOrderBy.name));
        } else if (is(singleOrderBy, SQL)) {
          for (let i = 0;i < singleOrderBy.queryChunks.length; i++) {
            const chunk = singleOrderBy.queryChunks[i];
            if (is(chunk, SQLiteColumn)) {
              singleOrderBy.queryChunks[i] = sql.identifier(this.casing.getColumnCasing(chunk));
            }
          }
          orderByValues.push(sql`${singleOrderBy}`);
        } else {
          orderByValues.push(sql`${singleOrderBy}`);
        }
      }
      orderBySql = sql` order by ${sql.join(orderByValues, sql`, `)}`;
    }
    const limitSql = typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : undefined;
    const operatorChunk = sql.raw(`${type} ${isAll ? "all " : ""}`);
    const offsetSql = offset ? sql` offset ${offset}` : undefined;
    return sql`${leftChunk}${operatorChunk}${rightChunk}${orderBySql}${limitSql}${offsetSql}`;
  }
  buildInsertQuery({
    table,
    values: valuesOrSelect,
    onConflict,
    returning,
    withList,
    select
  }) {
    const valuesSqlList = [];
    const columns = table[Table.Symbol.Columns];
    const colEntries = Object.entries(columns).filter(([_, col]) => !col.shouldDisableInsert());
    const insertOrder = colEntries.map(([, column]) => sql.identifier(this.casing.getColumnCasing(column)));
    if (select) {
      const select2 = valuesOrSelect;
      if (is(select2, SQL)) {
        valuesSqlList.push(select2);
      } else {
        valuesSqlList.push(select2.getSQL());
      }
    } else {
      const values = valuesOrSelect;
      valuesSqlList.push(sql.raw("values "));
      for (const [valueIndex, value] of values.entries()) {
        const valueList = [];
        for (const [fieldName, col] of colEntries) {
          const colValue = value[fieldName];
          if (colValue === undefined || is(colValue, Param) && colValue.value === undefined) {
            let defaultValue;
            if (col.default !== null && col.default !== undefined) {
              defaultValue = is(col.default, SQL) ? col.default : sql.param(col.default, col);
            } else if (col.defaultFn !== undefined) {
              const defaultFnResult = col.defaultFn();
              defaultValue = is(defaultFnResult, SQL) ? defaultFnResult : sql.param(defaultFnResult, col);
            } else if (!col.default && col.onUpdateFn !== undefined) {
              const onUpdateFnResult = col.onUpdateFn();
              defaultValue = is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col);
            } else {
              defaultValue = sql`null`;
            }
            valueList.push(defaultValue);
          } else {
            valueList.push(colValue);
          }
        }
        valuesSqlList.push(valueList);
        if (valueIndex < values.length - 1) {
          valuesSqlList.push(sql`, `);
        }
      }
    }
    const withSql = this.buildWithCTE(withList);
    const valuesSql = sql.join(valuesSqlList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : undefined;
    const onConflictSql = onConflict?.length ? sql.join(onConflict) : undefined;
    return sql`${withSql}insert into ${table} ${insertOrder} ${valuesSql}${onConflictSql}${returningSql}`;
  }
  sqlToQuery(sql2, invokeSource) {
    return sql2.toQuery({
      casing: this.casing,
      escapeName: this.escapeName,
      escapeParam: this.escapeParam,
      escapeString: this.escapeString,
      invokeSource
    });
  }
  buildRelationalQuery({
    fullSchema,
    schema,
    tableNamesMap,
    table,
    tableConfig,
    queryConfig: config,
    tableAlias,
    nestedQueryRelation,
    joinOn
  }) {
    let selection = [];
    let limit, offset, orderBy = [], where;
    const joins = [];
    if (config === true) {
      const selectionEntries = Object.entries(tableConfig.columns);
      selection = selectionEntries.map(([key, value]) => ({
        dbKey: value.name,
        tsKey: key,
        field: aliasedTableColumn(value, tableAlias),
        relationTableTsKey: undefined,
        isJson: false,
        selection: []
      }));
    } else {
      const aliasedColumns = Object.fromEntries(Object.entries(tableConfig.columns).map(([key, value]) => [
        key,
        aliasedTableColumn(value, tableAlias)
      ]));
      if (config.where) {
        const whereSql = typeof config.where === "function" ? config.where(aliasedColumns, getOperators()) : config.where;
        where = whereSql && mapColumnsInSQLToAlias(whereSql, tableAlias);
      }
      const fieldsSelection = [];
      let selectedColumns = [];
      if (config.columns) {
        let isIncludeMode = false;
        for (const [field, value] of Object.entries(config.columns)) {
          if (value === undefined) {
            continue;
          }
          if (field in tableConfig.columns) {
            if (!isIncludeMode && value === true) {
              isIncludeMode = true;
            }
            selectedColumns.push(field);
          }
        }
        if (selectedColumns.length > 0) {
          selectedColumns = isIncludeMode ? selectedColumns.filter((c) => config.columns?.[c] === true) : Object.keys(tableConfig.columns).filter((key) => !selectedColumns.includes(key));
        }
      } else {
        selectedColumns = Object.keys(tableConfig.columns);
      }
      for (const field of selectedColumns) {
        const column = tableConfig.columns[field];
        fieldsSelection.push({ tsKey: field, value: column });
      }
      let selectedRelations = [];
      if (config.with) {
        selectedRelations = Object.entries(config.with).filter((entry) => !!entry[1]).map(([tsKey, queryConfig]) => ({
          tsKey,
          queryConfig,
          relation: tableConfig.relations[tsKey]
        }));
      }
      let extras;
      if (config.extras) {
        extras = typeof config.extras === "function" ? config.extras(aliasedColumns, { sql }) : config.extras;
        for (const [tsKey, value] of Object.entries(extras)) {
          fieldsSelection.push({
            tsKey,
            value: mapColumnsInAliasedSQLToAlias(value, tableAlias)
          });
        }
      }
      for (const { tsKey, value } of fieldsSelection) {
        selection.push({
          dbKey: is(value, SQL.Aliased) ? value.fieldAlias : tableConfig.columns[tsKey].name,
          tsKey,
          field: is(value, Column) ? aliasedTableColumn(value, tableAlias) : value,
          relationTableTsKey: undefined,
          isJson: false,
          selection: []
        });
      }
      let orderByOrig = typeof config.orderBy === "function" ? config.orderBy(aliasedColumns, getOrderByOperators()) : config.orderBy ?? [];
      if (!Array.isArray(orderByOrig)) {
        orderByOrig = [orderByOrig];
      }
      orderBy = orderByOrig.map((orderByValue) => {
        if (is(orderByValue, Column)) {
          return aliasedTableColumn(orderByValue, tableAlias);
        }
        return mapColumnsInSQLToAlias(orderByValue, tableAlias);
      });
      limit = config.limit;
      offset = config.offset;
      for (const {
        tsKey: selectedRelationTsKey,
        queryConfig: selectedRelationConfigValue,
        relation
      } of selectedRelations) {
        const normalizedRelation = normalizeRelation(schema, tableNamesMap, relation);
        const relationTableName = getTableUniqueName(relation.referencedTable);
        const relationTableTsName = tableNamesMap[relationTableName];
        const relationTableAlias = `${tableAlias}_${selectedRelationTsKey}`;
        const joinOn2 = and(...normalizedRelation.fields.map((field2, i) => eq(aliasedTableColumn(normalizedRelation.references[i], relationTableAlias), aliasedTableColumn(field2, tableAlias))));
        const builtRelation = this.buildRelationalQuery({
          fullSchema,
          schema,
          tableNamesMap,
          table: fullSchema[relationTableTsName],
          tableConfig: schema[relationTableTsName],
          queryConfig: is(relation, One) ? selectedRelationConfigValue === true ? { limit: 1 } : { ...selectedRelationConfigValue, limit: 1 } : selectedRelationConfigValue,
          tableAlias: relationTableAlias,
          joinOn: joinOn2,
          nestedQueryRelation: relation
        });
        const field = sql`(${builtRelation.sql})`.as(selectedRelationTsKey);
        selection.push({
          dbKey: selectedRelationTsKey,
          tsKey: selectedRelationTsKey,
          field,
          relationTableTsKey: relationTableTsName,
          isJson: true,
          selection: builtRelation.selection
        });
      }
    }
    if (selection.length === 0) {
      throw new DrizzleError({
        message: `No fields selected for table "${tableConfig.tsName}" ("${tableAlias}"). You need to have at least one item in "columns", "with" or "extras". If you need to select all columns, omit the "columns" key or set it to undefined.`
      });
    }
    let result;
    where = and(joinOn, where);
    if (nestedQueryRelation) {
      let field = sql`json_array(${sql.join(selection.map(({ field: field2 }) => is(field2, SQLiteColumn) ? sql.identifier(this.casing.getColumnCasing(field2)) : is(field2, SQL.Aliased) ? field2.sql : field2), sql`, `)})`;
      if (is(nestedQueryRelation, Many)) {
        field = sql`coalesce(json_group_array(${field}), json_array())`;
      }
      const nestedSelection = [
        {
          dbKey: "data",
          tsKey: "data",
          field: field.as("data"),
          isJson: true,
          relationTableTsKey: tableConfig.tsName,
          selection
        }
      ];
      const needsSubquery = limit !== undefined || offset !== undefined || orderBy.length > 0;
      if (needsSubquery) {
        result = this.buildSelectQuery({
          table: aliasedTable(table, tableAlias),
          fields: {},
          fieldsFlat: [
            {
              path: [],
              field: sql.raw("*")
            }
          ],
          where,
          limit,
          offset,
          orderBy,
          setOperators: []
        });
        where = undefined;
        limit = undefined;
        offset = undefined;
        orderBy = undefined;
      } else {
        result = aliasedTable(table, tableAlias);
      }
      result = this.buildSelectQuery({
        table: is(result, SQLiteTable) ? result : new Subquery(result, {}, tableAlias),
        fields: {},
        fieldsFlat: nestedSelection.map(({ field: field2 }) => ({
          path: [],
          field: is(field2, Column) ? aliasedTableColumn(field2, tableAlias) : field2
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    } else {
      result = this.buildSelectQuery({
        table: aliasedTable(table, tableAlias),
        fields: {},
        fieldsFlat: selection.map(({ field }) => ({
          path: [],
          field: is(field, Column) ? aliasedTableColumn(field, tableAlias) : field
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    }
    return {
      tableTsKey: tableConfig.tsName,
      sql: result,
      selection
    };
  }
}

class SQLiteSyncDialect extends SQLiteDialect {
  static [entityKind] = "SQLiteSyncDialect";
  migrate(migrations, session, config) {
    const migrationsTable = config === undefined ? "__drizzle_migrations" : typeof config === "string" ? "__drizzle_migrations" : config.migrationsTable ?? "__drizzle_migrations";
    const migrationTableCreate = sql`
			CREATE TABLE IF NOT EXISTS ${sql.identifier(migrationsTable)} (
				id SERIAL PRIMARY KEY,
				hash text NOT NULL,
				created_at numeric
			)
		`;
    session.run(migrationTableCreate);
    const dbMigrations = session.values(sql`SELECT id, hash, created_at FROM ${sql.identifier(migrationsTable)} ORDER BY created_at DESC LIMIT 1`);
    const lastDbMigration = dbMigrations[0] ?? undefined;
    session.run(sql`BEGIN`);
    try {
      for (const migration of migrations) {
        if (!lastDbMigration || Number(lastDbMigration[2]) < migration.folderMillis) {
          for (const stmt of migration.sql) {
            session.run(sql.raw(stmt));
          }
          session.run(sql`INSERT INTO ${sql.identifier(migrationsTable)} ("hash", "created_at") VALUES(${migration.hash}, ${migration.folderMillis})`);
        }
      }
      session.run(sql`COMMIT`);
    } catch (e) {
      session.run(sql`ROLLBACK`);
      throw e;
    }
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/query-builders/query-builder.js
class TypedQueryBuilder {
  static [entityKind] = "TypedQueryBuilder";
  getSelectedFields() {
    return this._.selectedFields;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/select.js
class SQLiteSelectBuilder {
  static [entityKind] = "SQLiteSelectBuilder";
  fields;
  session;
  dialect;
  withList;
  distinct;
  constructor(config) {
    this.fields = config.fields;
    this.session = config.session;
    this.dialect = config.dialect;
    this.withList = config.withList;
    this.distinct = config.distinct;
  }
  from(source) {
    const isPartialSelect = !!this.fields;
    let fields;
    if (this.fields) {
      fields = this.fields;
    } else if (is(source, Subquery)) {
      fields = Object.fromEntries(Object.keys(source._.selectedFields).map((key) => [key, source[key]]));
    } else if (is(source, SQLiteViewBase)) {
      fields = source[ViewBaseConfig].selectedFields;
    } else if (is(source, SQL)) {
      fields = {};
    } else {
      fields = getTableColumns(source);
    }
    return new SQLiteSelectBase({
      table: source,
      fields,
      isPartialSelect,
      session: this.session,
      dialect: this.dialect,
      withList: this.withList,
      distinct: this.distinct
    });
  }
}

class SQLiteSelectQueryBuilderBase extends TypedQueryBuilder {
  static [entityKind] = "SQLiteSelectQueryBuilder";
  _;
  config;
  joinsNotNullableMap;
  tableName;
  isPartialSelect;
  session;
  dialect;
  cacheConfig = undefined;
  usedTables = /* @__PURE__ */ new Set;
  constructor({ table, fields, isPartialSelect, session, dialect, withList, distinct }) {
    super();
    this.config = {
      withList,
      table,
      fields: { ...fields },
      distinct,
      setOperators: []
    };
    this.isPartialSelect = isPartialSelect;
    this.session = session;
    this.dialect = dialect;
    this._ = {
      selectedFields: fields,
      config: this.config
    };
    this.tableName = getTableLikeName(table);
    this.joinsNotNullableMap = typeof this.tableName === "string" ? { [this.tableName]: true } : {};
    for (const item of extractUsedTable(table))
      this.usedTables.add(item);
  }
  getUsedTables() {
    return [...this.usedTables];
  }
  createJoin(joinType) {
    return (table, on) => {
      const baseTableName = this.tableName;
      const tableName = getTableLikeName(table);
      for (const item of extractUsedTable(table))
        this.usedTables.add(item);
      if (typeof tableName === "string" && this.config.joins?.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (!this.isPartialSelect) {
        if (Object.keys(this.joinsNotNullableMap).length === 1 && typeof baseTableName === "string") {
          this.config.fields = {
            [baseTableName]: this.config.fields
          };
        }
        if (typeof tableName === "string" && !is(table, SQL)) {
          const selection = is(table, Subquery) ? table._.selectedFields : is(table, View) ? table[ViewBaseConfig].selectedFields : table[Table.Symbol.Columns];
          this.config.fields[tableName] = selection;
        }
      }
      if (typeof on === "function") {
        on = on(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
      }
      if (!this.config.joins) {
        this.config.joins = [];
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      if (typeof tableName === "string") {
        switch (joinType) {
          case "left": {
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
          case "right": {
            this.joinsNotNullableMap = Object.fromEntries(Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false]));
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "cross":
          case "inner": {
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "full": {
            this.joinsNotNullableMap = Object.fromEntries(Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false]));
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
        }
      }
      return this;
    };
  }
  leftJoin = this.createJoin("left");
  rightJoin = this.createJoin("right");
  innerJoin = this.createJoin("inner");
  fullJoin = this.createJoin("full");
  crossJoin = this.createJoin("cross");
  createSetOperator(type, isAll) {
    return (rightSelection) => {
      const rightSelect = typeof rightSelection === "function" ? rightSelection(getSQLiteSetOperators()) : rightSelection;
      if (!haveSameKeys(this.getSelectedFields(), rightSelect.getSelectedFields())) {
        throw new Error("Set operator error (union / intersect / except): selected fields are not the same or are in a different order");
      }
      this.config.setOperators.push({ type, isAll, rightSelect });
      return this;
    };
  }
  union = this.createSetOperator("union", false);
  unionAll = this.createSetOperator("union", true);
  intersect = this.createSetOperator("intersect", false);
  except = this.createSetOperator("except", false);
  addSetOperators(setOperators) {
    this.config.setOperators.push(...setOperators);
    return this;
  }
  where(where) {
    if (typeof where === "function") {
      where = where(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
    }
    this.config.where = where;
    return this;
  }
  having(having) {
    if (typeof having === "function") {
      having = having(new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
    }
    this.config.having = having;
    return this;
  }
  groupBy(...columns) {
    if (typeof columns[0] === "function") {
      const groupBy = columns[0](new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      this.config.groupBy = Array.isArray(groupBy) ? groupBy : [groupBy];
    } else {
      this.config.groupBy = columns;
    }
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.fields, new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    } else {
      const orderByArray = columns;
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    }
    return this;
  }
  limit(limit) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).limit = limit;
    } else {
      this.config.limit = limit;
    }
    return this;
  }
  offset(offset) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).offset = offset;
    } else {
      this.config.offset = offset;
    }
    return this;
  }
  getSQL() {
    return this.dialect.buildSelectQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  as(alias) {
    const usedTables = [];
    usedTables.push(...extractUsedTable(this.config.table));
    if (this.config.joins) {
      for (const it of this.config.joins)
        usedTables.push(...extractUsedTable(it.table));
    }
    return new Proxy(new Subquery(this.getSQL(), this.config.fields, alias, false, [...new Set(usedTables)]), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
  }
  getSelectedFields() {
    return new Proxy(this.config.fields, new SelectionProxyHandler({ alias: this.tableName, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
  }
  $dynamic() {
    return this;
  }
}

class SQLiteSelectBase extends SQLiteSelectQueryBuilderBase {
  static [entityKind] = "SQLiteSelect";
  _prepare(isOneTimeQuery = true) {
    if (!this.session) {
      throw new Error("Cannot execute a query on a query builder. Please use a database instance instead.");
    }
    const fieldsList = orderSelectedFields(this.config.fields);
    const query = this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), fieldsList, "all", true, undefined, {
      type: "select",
      tables: [...this.usedTables]
    }, this.cacheConfig);
    query.joinsNotNullableMap = this.joinsNotNullableMap;
    return query;
  }
  $withCache(config) {
    this.cacheConfig = config === undefined ? { config: {}, enable: true, autoInvalidate: true } : config === false ? { enable: false } : { enable: true, autoInvalidate: true, ...config };
    return this;
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.all();
  }
}
applyMixins(SQLiteSelectBase, [QueryPromise]);
function createSetOperator(type, isAll) {
  return (leftSelect, rightSelect, ...restSelects) => {
    const setOperators = [rightSelect, ...restSelects].map((select) => ({
      type,
      isAll,
      rightSelect: select
    }));
    for (const setOperator of setOperators) {
      if (!haveSameKeys(leftSelect.getSelectedFields(), setOperator.rightSelect.getSelectedFields())) {
        throw new Error("Set operator error (union / intersect / except): selected fields are not the same or are in a different order");
      }
    }
    return leftSelect.addSetOperators(setOperators);
  };
}
var getSQLiteSetOperators = () => ({
  union,
  unionAll,
  intersect,
  except
});
var union = createSetOperator("union", false);
var unionAll = createSetOperator("union", true);
var intersect = createSetOperator("intersect", false);
var except = createSetOperator("except", false);

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/query-builder.js
class QueryBuilder {
  static [entityKind] = "SQLiteQueryBuilder";
  dialect;
  dialectConfig;
  constructor(dialect) {
    this.dialect = is(dialect, SQLiteDialect) ? dialect : undefined;
    this.dialectConfig = is(dialect, SQLiteDialect) ? undefined : dialect;
  }
  $with = (alias, selection) => {
    const queryBuilder = this;
    const as = (qb) => {
      if (typeof qb === "function") {
        qb = qb(queryBuilder);
      }
      return new Proxy(new WithSubquery(qb.getSQL(), selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}), alias, true), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
    };
    return { as };
  };
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: undefined,
        dialect: self.getDialect(),
        withList: queries
      });
    }
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: undefined,
        dialect: self.getDialect(),
        withList: queries,
        distinct: true
      });
    }
    return { select, selectDistinct };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? undefined, session: undefined, dialect: this.getDialect() });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? undefined,
      session: undefined,
      dialect: this.getDialect(),
      distinct: true
    });
  }
  getDialect() {
    if (!this.dialect) {
      this.dialect = new SQLiteSyncDialect(this.dialectConfig);
    }
    return this.dialect;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/insert.js
class SQLiteInsertBuilder {
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteInsertBuilder";
  values(values) {
    values = Array.isArray(values) ? values : [values];
    if (values.length === 0) {
      throw new Error("values() must be called with at least one value");
    }
    const mappedValues = values.map((entry) => {
      const result = {};
      const cols = this.table[Table.Symbol.Columns];
      for (const colKey of Object.keys(entry)) {
        const colValue = entry[colKey];
        result[colKey] = is(colValue, SQL) ? colValue : new Param(colValue, cols[colKey]);
      }
      return result;
    });
    return new SQLiteInsertBase(this.table, mappedValues, this.session, this.dialect, this.withList);
  }
  select(selectQuery) {
    const select = typeof selectQuery === "function" ? selectQuery(new QueryBuilder) : selectQuery;
    if (!is(select, SQL) && !haveSameKeys(this.table[Columns], select._.selectedFields)) {
      throw new Error("Insert select error: selected fields are not the same or are in a different order compared to the table definition");
    }
    return new SQLiteInsertBase(this.table, select, this.session, this.dialect, this.withList, true);
  }
}

class SQLiteInsertBase extends QueryPromise {
  constructor(table, values, session, dialect, withList, select) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { table, values, withList, select };
  }
  static [entityKind] = "SQLiteInsert";
  config;
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  onConflictDoNothing(config = {}) {
    if (!this.config.onConflict)
      this.config.onConflict = [];
    if (config.target === undefined) {
      this.config.onConflict.push(sql` on conflict do nothing`);
    } else {
      const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
      const whereSql = config.where ? sql` where ${config.where}` : sql``;
      this.config.onConflict.push(sql` on conflict ${targetSql} do nothing${whereSql}`);
    }
    return this;
  }
  onConflictDoUpdate(config) {
    if (config.where && (config.targetWhere || config.setWhere)) {
      throw new Error('You cannot use both "where" and "targetWhere"/"setWhere" at the same time - "where" is deprecated, use "targetWhere" or "setWhere" instead.');
    }
    if (!this.config.onConflict)
      this.config.onConflict = [];
    const whereSql = config.where ? sql` where ${config.where}` : undefined;
    const targetWhereSql = config.targetWhere ? sql` where ${config.targetWhere}` : undefined;
    const setWhereSql = config.setWhere ? sql` where ${config.setWhere}` : undefined;
    const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
    const setSql = this.dialect.buildUpdateSet(this.config.table, mapUpdateSet(this.config.table, config.set));
    this.config.onConflict.push(sql` on conflict ${targetSql}${targetWhereSql} do update set ${setSql}${whereSql}${setWhereSql}`);
    return this;
  }
  getSQL() {
    return this.dialect.buildInsertQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "insert",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/update.js
class SQLiteUpdateBuilder {
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteUpdateBuilder";
  set(values) {
    return new SQLiteUpdateBase(this.table, mapUpdateSet(this.table, values), this.session, this.dialect, this.withList);
  }
}

class SQLiteUpdateBase extends QueryPromise {
  constructor(table, set, session, dialect, withList) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { set, table, withList, joins: [] };
  }
  static [entityKind] = "SQLiteUpdate";
  config;
  from(source) {
    this.config.from = source;
    return this;
  }
  createJoin(joinType) {
    return (table, on) => {
      const tableName = getTableLikeName(table);
      if (typeof tableName === "string" && this.config.joins.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (typeof on === "function") {
        const from = this.config.from ? is(table, SQLiteTable) ? table[Table.Symbol.Columns] : is(table, Subquery) ? table._.selectedFields : is(table, SQLiteViewBase) ? table[ViewBaseConfig].selectedFields : undefined : undefined;
        on = on(new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })), from && new Proxy(from, new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })));
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      return this;
    };
  }
  leftJoin = this.createJoin("left");
  rightJoin = this.createJoin("right");
  innerJoin = this.createJoin("inner");
  fullJoin = this.createJoin("full");
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](new Proxy(this.config.table[Table.Symbol.Columns], new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })));
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  getSQL() {
    return this.dialect.buildUpdateQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](this.dialect.sqlToQuery(this.getSQL()), this.config.returning, this.config.returning ? "all" : "run", true, undefined, {
      type: "insert",
      tables: extractUsedTable(this.config.table)
    });
  }
  prepare() {
    return this._prepare(false);
  }
  run = (placeholderValues) => {
    return this._prepare().run(placeholderValues);
  };
  all = (placeholderValues) => {
    return this._prepare().all(placeholderValues);
  };
  get = (placeholderValues) => {
    return this._prepare().get(placeholderValues);
  };
  values = (placeholderValues) => {
    return this._prepare().values(placeholderValues);
  };
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/count.js
class SQLiteCountBuilder extends SQL {
  constructor(params) {
    super(SQLiteCountBuilder.buildEmbeddedCount(params.source, params.filters).queryChunks);
    this.params = params;
    this.session = params.session;
    this.sql = SQLiteCountBuilder.buildCount(params.source, params.filters);
  }
  sql;
  static [entityKind] = "SQLiteCountBuilderAsync";
  [Symbol.toStringTag] = "SQLiteCountBuilderAsync";
  session;
  static buildEmbeddedCount(source, filters) {
    return sql`(select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters})`;
  }
  static buildCount(source, filters) {
    return sql`select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters}`;
  }
  then(onfulfilled, onrejected) {
    return Promise.resolve(this.session.count(this.sql)).then(onfulfilled, onrejected);
  }
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
  finally(onFinally) {
    return this.then((value) => {
      onFinally?.();
      return value;
    }, (reason) => {
      onFinally?.();
      throw reason;
    });
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/query.js
class RelationalQueryBuilder {
  constructor(mode, fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session) {
    this.mode = mode;
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
  }
  static [entityKind] = "SQLiteAsyncRelationalQueryBuilder";
  findMany(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? config : {}, "many") : new SQLiteRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? config : {}, "many");
  }
  findFirst(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? { ...config, limit: 1 } : { limit: 1 }, "first") : new SQLiteRelationalQuery(this.fullSchema, this.schema, this.tableNamesMap, this.table, this.tableConfig, this.dialect, this.session, config ? { ...config, limit: 1 } : { limit: 1 }, "first");
  }
}

class SQLiteRelationalQuery extends QueryPromise {
  constructor(fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session, config, mode) {
    super();
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
    this.config = config;
    this.mode = mode;
  }
  static [entityKind] = "SQLiteAsyncRelationalQuery";
  mode;
  getSQL() {
    return this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    }).sql;
  }
  _prepare(isOneTimeQuery = false) {
    const { query, builtQuery } = this._toSQL();
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](builtQuery, undefined, this.mode === "first" ? "get" : "all", true, (rawRows, mapColumnValue) => {
      const rows = rawRows.map((row) => mapRelationalRow(this.schema, this.tableConfig, row, query.selection, mapColumnValue));
      if (this.mode === "first") {
        return rows[0];
      }
      return rows;
    });
  }
  prepare() {
    return this._prepare(false);
  }
  _toSQL() {
    const query = this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    });
    const builtQuery = this.dialect.sqlToQuery(query.sql);
    return { query, builtQuery };
  }
  toSQL() {
    return this._toSQL().builtQuery;
  }
  executeRaw() {
    if (this.mode === "first") {
      return this._prepare(false).get();
    }
    return this._prepare(false).all();
  }
  async execute() {
    return this.executeRaw();
  }
}

class SQLiteSyncRelationalQuery extends SQLiteRelationalQuery {
  static [entityKind] = "SQLiteSyncRelationalQuery";
  sync() {
    return this.executeRaw();
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/query-builders/raw.js
class SQLiteRaw extends QueryPromise {
  constructor(execute, getSQL, action, dialect, mapBatchResult) {
    super();
    this.execute = execute;
    this.getSQL = getSQL;
    this.dialect = dialect;
    this.mapBatchResult = mapBatchResult;
    this.config = { action };
  }
  static [entityKind] = "SQLiteRaw";
  config;
  getQuery() {
    return { ...this.dialect.sqlToQuery(this.getSQL()), method: this.config.action };
  }
  mapResult(result, isFromBatch) {
    return isFromBatch ? this.mapBatchResult(result) : result;
  }
  _prepare() {
    return this;
  }
  isResponseInArrayMode() {
    return false;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/db.js
class BaseSQLiteDatabase {
  constructor(resultKind, dialect, session, schema) {
    this.resultKind = resultKind;
    this.dialect = dialect;
    this.session = session;
    this._ = schema ? {
      schema: schema.schema,
      fullSchema: schema.fullSchema,
      tableNamesMap: schema.tableNamesMap
    } : {
      schema: undefined,
      fullSchema: {},
      tableNamesMap: {}
    };
    this.query = {};
    const query = this.query;
    if (this._.schema) {
      for (const [tableName, columns] of Object.entries(this._.schema)) {
        query[tableName] = new RelationalQueryBuilder(resultKind, schema.fullSchema, this._.schema, this._.tableNamesMap, schema.fullSchema[tableName], columns, dialect, session);
      }
    }
    this.$cache = { invalidate: async (_params) => {} };
  }
  static [entityKind] = "BaseSQLiteDatabase";
  query;
  $with = (alias, selection) => {
    const self = this;
    const as = (qb) => {
      if (typeof qb === "function") {
        qb = qb(new QueryBuilder(self.dialect));
      }
      return new Proxy(new WithSubquery(qb.getSQL(), selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}), alias, true), new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" }));
    };
    return { as };
  };
  $count(source, filters) {
    return new SQLiteCountBuilder({ source, filters, session: this.session });
  }
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: self.session,
        dialect: self.dialect,
        withList: queries
      });
    }
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? undefined,
        session: self.session,
        dialect: self.dialect,
        withList: queries,
        distinct: true
      });
    }
    function update(table) {
      return new SQLiteUpdateBuilder(table, self.session, self.dialect, queries);
    }
    function insert(into) {
      return new SQLiteInsertBuilder(into, self.session, self.dialect, queries);
    }
    function delete_(from) {
      return new SQLiteDeleteBase(from, self.session, self.dialect, queries);
    }
    return { select, selectDistinct, update, insert, delete: delete_ };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? undefined, session: this.session, dialect: this.dialect });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? undefined,
      session: this.session,
      dialect: this.dialect,
      distinct: true
    });
  }
  update(table) {
    return new SQLiteUpdateBuilder(table, this.session, this.dialect);
  }
  $cache;
  insert(into) {
    return new SQLiteInsertBuilder(into, this.session, this.dialect);
  }
  delete(from) {
    return new SQLiteDeleteBase(from, this.session, this.dialect);
  }
  run(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.run(sequel), () => sequel, "run", this.dialect, this.session.extractRawRunValueFromBatchResult.bind(this.session));
    }
    return this.session.run(sequel);
  }
  all(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.all(sequel), () => sequel, "all", this.dialect, this.session.extractRawAllValueFromBatchResult.bind(this.session));
    }
    return this.session.all(sequel);
  }
  get(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.get(sequel), () => sequel, "get", this.dialect, this.session.extractRawGetValueFromBatchResult.bind(this.session));
    }
    return this.session.get(sequel);
  }
  values(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(async () => this.session.values(sequel), () => sequel, "values", this.dialect, this.session.extractRawValuesValueFromBatchResult.bind(this.session));
    }
    return this.session.values(sequel);
  }
  transaction(transaction, config) {
    return this.session.transaction(transaction, config);
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/cache/core/cache.js
class Cache {
  static [entityKind] = "Cache";
}

class NoopCache extends Cache {
  strategy() {
    return "all";
  }
  static [entityKind] = "NoopCache";
  async get(_key) {
    return;
  }
  async put(_hashedQuery, _response, _tables, _config) {}
  async onMutate(_params) {}
}
async function hashQuery(sql, params) {
  const dataToHash = `${sql}-${JSON.stringify(params)}`;
  const encoder = new TextEncoder;
  const data = encoder.encode(dataToHash);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = [...new Uint8Array(hashBuffer)];
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/sqlite-core/session.js
class ExecuteResultSync extends QueryPromise {
  constructor(resultCb) {
    super();
    this.resultCb = resultCb;
  }
  static [entityKind] = "ExecuteResultSync";
  async execute() {
    return this.resultCb();
  }
  sync() {
    return this.resultCb();
  }
}

class SQLitePreparedQuery {
  constructor(mode, executeMethod, query, cache, queryMetadata, cacheConfig) {
    this.mode = mode;
    this.executeMethod = executeMethod;
    this.query = query;
    this.cache = cache;
    this.queryMetadata = queryMetadata;
    this.cacheConfig = cacheConfig;
    if (cache && cache.strategy() === "all" && cacheConfig === undefined) {
      this.cacheConfig = { enable: true, autoInvalidate: true };
    }
    if (!this.cacheConfig?.enable) {
      this.cacheConfig = undefined;
    }
  }
  static [entityKind] = "PreparedQuery";
  joinsNotNullableMap;
  async queryWithCache(queryString, params, query) {
    if (this.cache === undefined || is(this.cache, NoopCache) || this.queryMetadata === undefined) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.cacheConfig && !this.cacheConfig.enable) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if ((this.queryMetadata.type === "insert" || this.queryMetadata.type === "update" || this.queryMetadata.type === "delete") && this.queryMetadata.tables.length > 0) {
      try {
        const [res] = await Promise.all([
          query(),
          this.cache.onMutate({ tables: this.queryMetadata.tables })
        ]);
        return res;
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (!this.cacheConfig) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.queryMetadata.type === "select") {
      const fromCache = await this.cache.get(this.cacheConfig.tag ?? await hashQuery(queryString, params), this.queryMetadata.tables, this.cacheConfig.tag !== undefined, this.cacheConfig.autoInvalidate);
      if (fromCache === undefined) {
        let result;
        try {
          result = await query();
        } catch (e) {
          throw new DrizzleQueryError(queryString, params, e);
        }
        await this.cache.put(this.cacheConfig.tag ?? await hashQuery(queryString, params), result, this.cacheConfig.autoInvalidate ? this.queryMetadata.tables : [], this.cacheConfig.tag !== undefined, this.cacheConfig.config);
        return result;
      }
      return fromCache;
    }
    try {
      return await query();
    } catch (e) {
      throw new DrizzleQueryError(queryString, params, e);
    }
  }
  getQuery() {
    return this.query;
  }
  mapRunResult(result, _isFromBatch) {
    return result;
  }
  mapAllResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  mapGetResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  execute(placeholderValues) {
    if (this.mode === "async") {
      return this[this.executeMethod](placeholderValues);
    }
    return new ExecuteResultSync(() => this[this.executeMethod](placeholderValues));
  }
  mapResult(response, isFromBatch) {
    switch (this.executeMethod) {
      case "run": {
        return this.mapRunResult(response, isFromBatch);
      }
      case "all": {
        return this.mapAllResult(response, isFromBatch);
      }
      case "get": {
        return this.mapGetResult(response, isFromBatch);
      }
    }
  }
}

class SQLiteSession {
  constructor(dialect) {
    this.dialect = dialect;
  }
  static [entityKind] = "SQLiteSession";
  prepareOneTimeQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig) {
    return this.prepareQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig);
  }
  run(query) {
    const staticQuery = this.dialect.sqlToQuery(query);
    try {
      return this.prepareOneTimeQuery(staticQuery, undefined, "run", false).run();
    } catch (err) {
      throw new DrizzleError({ cause: err, message: `Failed to run the query '${staticQuery.sql}'` });
    }
  }
  extractRawRunValueFromBatchResult(result) {
    return result;
  }
  all(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).all();
  }
  extractRawAllValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  get(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).get();
  }
  extractRawGetValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  values(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), undefined, "run", false).values();
  }
  async count(sql) {
    const result = await this.values(sql);
    return result[0][0];
  }
  extractRawValuesValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
}

class SQLiteTransaction extends BaseSQLiteDatabase {
  constructor(resultType, dialect, session, schema, nestedIndex = 0) {
    super(resultType, dialect, session, schema);
    this.schema = schema;
    this.nestedIndex = nestedIndex;
  }
  static [entityKind] = "SQLiteTransaction";
  rollback() {
    throw new TransactionRollbackError;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/better-sqlite3/session.js
class BetterSQLiteSession extends SQLiteSession {
  constructor(client, dialect, schema, options = {}) {
    super(dialect);
    this.client = client;
    this.schema = schema;
    this.logger = options.logger ?? new NoopLogger;
    this.cache = options.cache ?? new NoopCache;
  }
  static [entityKind] = "BetterSQLiteSession";
  logger;
  cache;
  prepareQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig) {
    const stmt = this.client.prepare(query.sql);
    return new PreparedQuery(stmt, query, this.logger, this.cache, queryMetadata, cacheConfig, fields, executeMethod, isResponseInArrayMode, customResultMapper);
  }
  transaction(transaction, config = {}) {
    const tx = new BetterSQLiteTransaction("sync", this.dialect, this, this.schema);
    const nativeTx = this.client.transaction(transaction);
    return nativeTx[config.behavior ?? "deferred"](tx);
  }
}

class BetterSQLiteTransaction extends SQLiteTransaction {
  static [entityKind] = "BetterSQLiteTransaction";
  transaction(transaction) {
    const savepointName = `sp${this.nestedIndex}`;
    const tx = new BetterSQLiteTransaction("sync", this.dialect, this.session, this.schema, this.nestedIndex + 1);
    this.session.run(sql.raw(`savepoint ${savepointName}`));
    try {
      const result = transaction(tx);
      this.session.run(sql.raw(`release savepoint ${savepointName}`));
      return result;
    } catch (err) {
      this.session.run(sql.raw(`rollback to savepoint ${savepointName}`));
      throw err;
    }
  }
}

class PreparedQuery extends SQLitePreparedQuery {
  constructor(stmt, query, logger, cache, queryMetadata, cacheConfig, fields, executeMethod, _isResponseInArrayMode, customResultMapper) {
    super("sync", executeMethod, query, cache, queryMetadata, cacheConfig);
    this.stmt = stmt;
    this.logger = logger;
    this.fields = fields;
    this._isResponseInArrayMode = _isResponseInArrayMode;
    this.customResultMapper = customResultMapper;
  }
  static [entityKind] = "BetterSQLitePreparedQuery";
  run(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return this.stmt.run(...params);
  }
  all(placeholderValues) {
    const { fields, joinsNotNullableMap, query, logger, stmt, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      const params = fillPlaceholders(query.params, placeholderValues ?? {});
      logger.logQuery(query.sql, params);
      return stmt.all(...params);
    }
    const rows = this.values(placeholderValues);
    if (customResultMapper) {
      return customResultMapper(rows);
    }
    return rows.map((row) => mapResultRow(fields, row, joinsNotNullableMap));
  }
  get(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    const { fields, stmt, joinsNotNullableMap, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      return stmt.get(...params);
    }
    const row = stmt.raw().get(...params);
    if (!row) {
      return;
    }
    if (customResultMapper) {
      return customResultMapper([row]);
    }
    return mapResultRow(fields, row, joinsNotNullableMap);
  }
  values(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return this.stmt.raw().all(...params);
  }
  isResponseInArrayMode() {
    return this._isResponseInArrayMode;
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/drizzle-orm/better-sqlite3/driver.js
class BetterSQLite3Database extends BaseSQLiteDatabase {
  static [entityKind] = "BetterSQLite3Database";
}
function construct(client, config = {}) {
  const dialect = new SQLiteSyncDialect({ casing: config.casing });
  let logger;
  if (config.logger === true) {
    logger = new DefaultLogger;
  } else if (config.logger !== false) {
    logger = config.logger;
  }
  let schema;
  if (config.schema) {
    const tablesConfig = extractTablesRelationalConfig(config.schema, createTableRelationsHelpers);
    schema = {
      fullSchema: config.schema,
      schema: tablesConfig.tables,
      tableNamesMap: tablesConfig.tableNamesMap
    };
  }
  const session = new BetterSQLiteSession(client, dialect, schema, { logger });
  const db = new BetterSQLite3Database("sync", dialect, session, schema);
  db.$client = client;
  return db;
}
function drizzle(...params) {
  if (params[0] === undefined || typeof params[0] === "string") {
    const instance = params[0] === undefined ? new Client : new Client(params[0]);
    return construct(instance, params[1]);
  }
  if (isConfig(params[0])) {
    const { connection, client, ...drizzleConfig } = params[0];
    if (client)
      return construct(client, drizzleConfig);
    if (typeof connection === "object") {
      const { source, ...options } = connection;
      const instance2 = new Client(source, options);
      return construct(instance2, drizzleConfig);
    }
    const instance = new Client(connection);
    return construct(instance, drizzleConfig);
  }
  return construct(params[0], params[1]);
}
((drizzle2) => {
  function mock(config) {
    return construct({}, config);
  }
  drizzle2.mock = mock;
})(drizzle || (drizzle = {}));

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer2 = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer2;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/versions.js
var version2 = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version2;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  if (def.values.length === 0) {
    throw new Error("Cannot create literal schema with no valid values");
  }
  const values = new Set(def.values);
  inst._zod.values = values;
  inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process2(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process2(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process2(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process2(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var literalProcessor = (schema, ctx, json, _params) => {
  const def = schema._zod.def;
  const vals = [];
  for (const val of def.values) {
    if (val === undefined) {
      if (ctx.unrepresentable === "throw") {
        throw new Error("Literal `undefined` cannot be represented in JSON Schema");
      }
    } else if (typeof val === "bigint") {
      if (ctx.unrepresentable === "throw") {
        throw new Error("BigInt literals cannot be represented in JSON Schema");
      } else {
        vals.push(Number(val));
      }
    } else {
      vals.push(val);
    }
  }
  if (vals.length === 0) {} else if (vals.length === 1) {
    const val = vals[0];
    json.type = val === null ? "null" : typeof val;
    if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
      json.enum = [val];
    } else {
      json.const = val;
    }
  } else {
    if (vals.every((v) => typeof v === "number"))
      json.type = "number";
    if (vals.every((v) => typeof v === "string"))
      json.type = "string";
    if (vals.every((v) => typeof v === "boolean"))
      json.type = "boolean";
    if (vals.every((v) => v === null))
      json.type = "null";
    json.enum = vals;
  }
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process2(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process2(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process2(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process2(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process2(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process2(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process2(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process2(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process2(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process2(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process2(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../../home/hatch/workspace/ts-spaces/punching-software/node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union2([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union2(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
// shim/space-sdk/index.js
function defineAction(config) {
  return config;
}

// server/src/schema.ts
var categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0)
});
var items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id"),
  name: text("name").notNull(),
  priceFils: integer("price_fils").notNull().default(0),
  active: integer("active").notNull().default(1),
  sort: integer("sort").notNull().default(0),
  ingredients: text("ingredients").notNull().default("")
});
var itemIngredients = sqliteTable("item_ingredients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemId: integer("item_id").notNull(),
  name: text("name").notNull(),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["g", "kg", "ml", "litre", "pcs"] }).notNull().default("g"),
  sort: integer("sort").notNull().default(0)
});
var bills = sqliteTable("bills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  billNo: integer("bill_no").notNull().default(0),
  orderType: text("order_type").notNull().default("Take Away"),
  payment: text("payment").notNull().default("Cash"),
  paymentSplits: text("payment_splits").notNull().default(""),
  subtotalFils: integer("subtotal_fils").notNull().default(0),
  discountPct: integer("discount_pct").notNull().default(0),
  discountFils: integer("discount_fils").notNull().default(0),
  totalFils: integer("total_fils").notNull().default(0),
  paidFils: integer("paid_fils").notNull().default(0),
  changeFils: integer("change_fils").notNull().default(0),
  vatFils: integer("vat_fils").notNull().default(0),
  note: text("note").notNull().default(""),
  status: text("status", { enum: ["open", "paid", "void", "cancelled"] }).notNull().default("paid"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  voidReason: text("void_reason").notNull().default(""),
  clientRef: text("client_ref").notNull().default(""),
  shift: text("shift", { enum: ["", "morning", "night"] }).notNull().default(""),
  pickupStatus: text("pickup_status", {
    enum: ["", "ready", "picked_up"]
  }).notNull().default(""),
  pickupReadyAt: integer("pickup_ready_at", { mode: "timestamp_ms" }),
  pickupDoneAt: integer("pickup_done_at", { mode: "timestamp_ms" })
});
var billLines = sqliteTable("bill_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull(),
  itemId: integer("item_id").notNull().default(0),
  name: text("name").notNull(),
  priceFils: integer("price_fils").notNull().default(0),
  qty: integer("qty").notNull().default(1)
});
var billIngredientUsage = sqliteTable("bill_ingredient_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  itemId: integer("item_id").notNull().default(0),
  itemName: text("item_name").notNull().default(""),
  itemQty: integer("item_qty").notNull().default(0),
  ingredientName: text("ingredient_name").notNull(),
  baseUnit: text("base_unit", { enum: ["g", "ml", "pcs"] }).notNull().default("g"),
  usageBaseMilli: integer("usage_base_milli").notNull().default(0)
});
var settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});
var cashMovements = sqliteTable("cash_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  kind: text("kind", { enum: ["in", "out"] }).notNull().default("out"),
  amountFils: integer("amount_fils").notNull().default(0),
  reason: text("reason").notNull().default(""),
  denominations: text("denominations").notNull().default(""),
  clientRef: text("client_ref").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var voidApprovals = sqliteTable("void_approvals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  billId: integer("bill_id").notNull().default(0),
  kind: text("kind", { enum: ["bill", "cashout", "logout"] }).notNull().default("bill"),
  differenceFils: integer("difference_fils").notNull().default(0),
  countedFils: integer("counted_fils").notNull().default(0),
  expectedFils: integer("expected_fils").notNull().default(0),
  managerReason: text("manager_reason").notNull().default(""),
  reasonOption: text("reason_option").notNull().default(""),
  status: text("status", {
    enum: ["pending", "approved", "rejected", "done", "cancelled", "expired"]
  }).notNull().default("pending"),
  dotCount: integer("dot_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var cashSummaries = sqliteTable("cash_summaries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  workerName: text("worker_name").notNull().default(""),
  countedFils: integer("counted_fils").notNull().default(0),
  expectedFils: integer("expected_fils").notNull().default(0),
  differenceFils: integer("difference_fils").notNull().default(0),
  denominations: text("denominations").notNull().default(""),
  snapshot: text("snapshot").notNull().default(""),
  managerReason: text("manager_reason").notNull().default(""),
  reasonOption: text("reason_option").notNull().default(""),
  clientRef: text("client_ref").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var managerExpenses = sqliteTable("manager_expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  name: text("name").notNull(),
  amountFils: integer("amount_fils").notNull().default(0),
  expenseDate: text("expense_date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var staff = sqliteTable("staff", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  position: text("position").notNull().default(""),
  phone: text("phone").notNull().default(""),
  salaryFils: integer("salary_fils").notNull().default(0),
  dutyStart: text("duty_start").notNull().default(""),
  dutyEnd: text("duty_end").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var attendance = sqliteTable("attendance", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  staffId: integer("staff_id").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  attDate: text("att_date").notNull(),
  status: text("status", { enum: ["present", "absent", "late"] }).notNull().default("present"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var stockItems = sqliteTable("stock_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  lowLimitMilli: integer("low_limit_milli").notNull().default(0),
  catalogId: integer("catalog_id").notNull().default(0),
  sort: integer("sort").notNull().default(999),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  supplies: text("supplies").notNull().default(""),
  balanceDueFils: integer("balance_due_fils").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var wasteLog = sqliteTable("waste_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  itemName: text("item_name").notNull(),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  reason: text("reason").notNull().default(""),
  lossFils: integer("loss_fils").notNull().default(0),
  wasteDate: text("waste_date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var refunds = sqliteTable("refunds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull().default(0),
  billNo: integer("bill_no").notNull().default(0),
  branchCode: text("branch_code").notNull().default(""),
  amountFils: integer("amount_fils").notNull().default(0),
  reason: text("reason").notNull().default(""),
  status: text("status", { enum: ["pending", "approved", "paid"] }).notNull().default("pending"),
  refundDate: text("refund_date").notNull(),
  paidDate: text("paid_date").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var dailyInventorySheets = sqliteTable("daily_inventory_sheets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  invDate: text("inv_date").notNull(),
  status: text("status", { enum: ["draft", "submitted"] }).notNull().default("draft"),
  submittedBy: text("submitted_by").notNull().default(""),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  editedAt: integer("edited_at", { mode: "timestamp_ms" }),
  editCount: integer("edit_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var dailyInventoryLines = sqliteTable("daily_inventory_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sheetId: integer("sheet_id").notNull(),
  stockItemId: integer("stock_item_id").notNull().default(0),
  itemName: text("item_name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  openingMilli: integer("opening_milli").notNull().default(0),
  receivedMilli: integer("received_milli").notNull().default(0),
  closingMilli: integer("closing_milli"),
  requiredMilli: integer("required_milli").notNull().default(0),
  openingText: text("opening_text").notNull().default(""),
  receivedText: text("received_text").notNull().default(""),
  closingText: text("closing_text").notNull().default(""),
  requiredText: text("required_text").notNull().default("")
});
var inventoryCatalog = sqliteTable("inventory_catalog", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  sort: integer("sort").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var additionalOrders = sqliteTable("additional_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  orderDate: text("order_date").notNull(),
  items: text("items").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var inventoryReceipts = sqliteTable("inventory_receipts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  receiptDate: text("receipt_date").notNull(),
  items: text("items").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var storeStockItems = sqliteTable("store_stock_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  catalogId: integer("catalog_id").notNull().default(0),
  name: text("name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  quantityText: text("quantity_text").notNull().default(""),
  lowLimitMilli: integer("low_limit_milli").notNull().default(0),
  sort: integer("sort").notNull().default(999),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var purchaseRequests = sqliteTable("purchase_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  catalogId: integer("catalog_id").notNull().default(0),
  itemName: text("item_name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] }).notNull().default("pcs"),
  quantityText: text("quantity_text").notNull().default(""),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  supplierName: text("supplier_name").notNull().default(""),
  status: text("status", { enum: ["pending", "ordered", "received"] }).notNull().default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  receivedAt: integer("received_at", { mode: "timestamp_ms" })
});
var sentInventory = sqliteTable("sent_inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  sendDate: text("send_date").notNull(),
  items: text("items").notNull().default("[]"),
  status: text("status", { enum: ["sent", "received"] }).notNull().default("sent"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  receivedAt: integer("received_at", { mode: "timestamp_ms" })
});
var dailyBackups = sqliteTable("daily_backups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  backupDate: text("backup_date").notNull(),
  kind: text("kind", { enum: ["daily", "weekly", "before-restore"] }).notNull().default("daily"),
  content: text("content").notNull().default(""),
  totalRecords: integer("total_records").notNull().default(0),
  sizeBytes: integer("size_bytes").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var staffPunches = sqliteTable("staff_punches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  staffId: integer("staff_id").notNull().default(0),
  staffName: text("staff_name").notNull().default(""),
  branchCode: text("branch_code").notNull().default(""),
  action: text("action", { enum: ["in", "out"] }).notNull().default("in"),
  punchDate: text("punch_date").notNull().default(""),
  punchedAt: integer("punched_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  clientRef: text("client_ref").notNull().default("")
});
var branchPresence = sqliteTable("branch_presence", {
  branchCode: text("branch_code").primaryKey(),
  state: text("state", { enum: ["online", "offline", "logout"] }).notNull().default("online"),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  lastOfflineAt: integer("last_offline_at", { mode: "timestamp_ms" }),
  lastOnlineAt: integer("last_online_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var securityEvents = sqliteTable("security_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  role: text("role").notNull().default(""),
  branchCode: text("branch_code").notNull().default(""),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var authSessions = sqliteTable("auth_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tokenHash: text("token_hash").notNull(),
  role: text("role").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  device: text("device").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" })
});
var loginAttempts = sqliteTable("login_attempts", {
  attemptKey: text("attempt_key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  lastFailedAt: integer("last_failed_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});
var securityState = sqliteTable("security_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});
var processedClientRefs = sqliteTable("processed_client_refs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(),
  clientRef: text("client_ref").notNull(),
  resultJson: text("result_json").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date)
});

// server/src/actions.ts
var VAT_PCT = 10;
var VAT_TRN = "200000000000001";
var categorySchema = object({
  id: number2(),
  name: string2()
});
var itemSchema = object({
  id: number2(),
  categoryId: number2().nullable(),
  name: string2(),
  priceFils: number2(),
  active: boolean2()
});
var recipeUnitSchema = _enum(["g", "kg", "ml", "litre", "pcs"]);
var recipeRowSchema = object({
  name: string2(),
  quantityMilli: number2(),
  unit: recipeUnitSchema
});
var managerItemSchema = itemSchema.extend({
  ingredients: string2(),
  recipe: array(recipeRowSchema)
});
var billLineSchema = object({
  name: string2(),
  priceFils: number2(),
  qty: number2()
});
var paymentSplitSchema = object({
  payment: string2(),
  amountFils: number2()
});
var billSchema = object({
  id: number2(),
  branchCode: string2(),
  billNo: number2(),
  orderType: string2(),
  payment: string2(),
  splits: array(paymentSplitSchema),
  subtotalFils: number2(),
  discountPct: number2(),
  discountFils: number2(),
  totalFils: number2(),
  paidFils: number2(),
  changeFils: number2(),
  vatFils: number2(),
  note: string2(),
  status: _enum(["open", "paid", "void", "cancelled"]),
  createdAt: string2(),
  closedAt: string2().nullable(),
  voidReason: string2(),
  clientRef: string2(),
  shift: _enum(["", "morning", "night"]),
  lines: array(billLineSchema)
});
var pickupOrderSchema = billSchema.extend({
  pickupStatus: _enum(["waiting", "ready", "picked_up"]),
  pickupReadyAt: string2().nullable(),
  pickupDoneAt: string2().nullable()
});
var PICKUP_ORDER_TYPES = ["Pickup", "Car Pickup"];
function billSplits(row) {
  if (row.paymentSplits) {
    try {
      const parsed = JSON.parse(row.paymentSplits);
      if (Array.isArray(parsed)) {
        const parts = parsed.filter((p) => typeof p === "object" && p !== null && typeof p.payment === "string" && typeof p.amountFils === "number" && p.amountFils > 0);
        if (parts.length > 0)
          return parts;
      }
    } catch {}
  }
  if (row.payment === "Unpaid")
    return [];
  return [{ payment: row.payment, amountFils: row.totalFils }];
}
function resolvePayment(payment, paidFils, splits, totalFils) {
  const parts = splits.filter((s) => s.amountFils > 0);
  if (parts.length > 1 || parts.length === 1 && parts[0]?.payment !== payment) {
    const sum = parts.reduce((s, p) => s + p.amountFils, 0);
    if (sum !== totalFils) {
      throw new Error("Split amounts do not add up to the bill total. Fix the split amounts and try again.");
    }
    return {
      label: parts.map((p) => p.payment).join(" + "),
      splits: parts,
      paidFils: totalFils,
      changeFils: 0
    };
  }
  if (payment === "Cash") {
    if (paidFils < totalFils) {
      throw new Error("Cash received is less than the bill total.");
    }
    return {
      label: payment,
      splits: [{ payment, amountFils: totalFils }],
      paidFils,
      changeFils: paidFils - totalFils
    };
  }
  return {
    label: payment,
    splits: [{ payment, amountFils: totalFils }],
    paidFils: totalFils,
    changeFils: 0
  };
}
function toBill(row, lines) {
  return {
    id: row.id,
    branchCode: row.branchCode,
    billNo: row.billNo,
    orderType: row.orderType,
    payment: row.payment,
    splits: billSplits(row),
    subtotalFils: row.subtotalFils,
    discountPct: row.discountPct,
    discountFils: row.discountFils,
    totalFils: row.totalFils,
    paidFils: row.paidFils,
    changeFils: row.changeFils,
    vatFils: row.vatFils,
    note: row.note,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    voidReason: row.voidReason,
    clientRef: row.clientRef ?? "",
    shift: billSalesShift(row),
    lines: lines.map((l) => ({
      name: l.name,
      priceFils: l.priceFils,
      qty: l.qty
    }))
  };
}
function toPickupOrder(row, lines) {
  return {
    ...toBill(row, lines),
    pickupStatus: row.pickupStatus === "ready" || row.pickupStatus === "picked_up" ? row.pickupStatus : "waiting",
    pickupReadyAt: row.pickupReadyAt ? row.pickupReadyAt.toISOString() : null,
    pickupDoneAt: row.pickupDoneAt ? row.pickupDoneAt.toISOString() : null
  };
}
async function loadSettings(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    shopName: map.get("shopName") ?? "Lofty POS",
    companyName: map.get("companyName") ?? "Lofty Donuts Cafe W.L.L",
    vatTrn: VAT_TRN,
    receiptNote: map.has("receiptNote") ? map.get("receiptNote") ?? "" : "Thank you for choosing Lofty Donuts!",
    branchName: map.get("branchName") ?? "Main Branch",
    vatPct: VAT_PCT,
    branchCode: map.get("branchCode") ?? "",
    branchAddress: map.get("branchAddress") ?? "",
    branchPhone: "",
    billBase: Number(map.get("billBase") ?? "0") || 0
  };
}
function demoPhoneForBillBase(billBase) {
  const series = Math.max(1, Math.round((billBase - 1) / 1e5));
  return `+973 3100 ${String(series).padStart(4, "0")}`;
}
function withDemoBranchPhone(branch) {
  return { ...branch, phone: demoPhoneForBillBase(branch.billBase) };
}
var DEFAULT_BRANCHES = [
  { name: "Zallaq", code: "ZAL", billBase: 100001, addr: "62, Zallaq, Block 902", phone: "+973 3100 0001", area: "Zallaq", active: true },
  { name: "Hoora", code: "HOO", billBase: 200001, addr: "Building 236, Road 18, Block 321, Manama (Exhibition Avenue)", phone: "+973 3100 0002", area: "Hoora", active: true },
  { name: "Shakhurah", code: "SHA", billBase: 300001, addr: "Shop 24, Building 34, Street 57, Block 481, Shakhurah", phone: "+973 3100 0003", area: "Shakhurah", active: true },
  { name: "Al Janabiah", code: "JAN", billBase: 400001, addr: "Janabiyah Highway, Block 571", phone: "+973 3100 0004", area: "Al Janabiah", active: true },
  { name: "Riffa", code: "RIF", billBase: 500001, addr: "Al Hajiyat, Riffa", phone: "+973 3100 0005", area: "Riffa", active: true },
  { name: "Galali", code: "GAL", billBase: 600001, addr: "5550, Galali, Block 253", phone: "+973 3100 0006", area: "Galali", active: true },
  { name: "Arad", code: "ARD", billBase: 700001, addr: "40, Arad", phone: "+973 3100 0007", area: "Arad", active: true },
  { name: "Salmabad", code: "SAL", billBase: 800001, addr: "Salmabad", phone: "+973 3100 0008", area: "Salmabad", active: true },
  { name: "Al Hidd", code: "HID", billBase: 900001, addr: "111 Avenue 16, Al Hidd, Block 111", phone: "+973 3100 0009", area: "Al Hidd", active: true },
  { name: "Salman City", code: "SLC", billBase: 1000001, addr: "Building 696M Shop 1, Road 8108, Block 581, Salman City", phone: "+973 3100 0010", area: "Salman City", active: true },
  { name: "Hamad Town", code: "HAM", billBase: 1100001, addr: "Block 1038,Road 3876,Building 3458,Shop 22", phone: "+973 3100 0011", area: "Hamad Town", active: true },
  { name: "University of Bahrain", code: "UNI", billBase: 1200001, addr: "University of Bahrain", phone: "+973 3100 0012", area: "University of Bahrain", active: true }
];
var branchSchema = object({
  name: string2(),
  code: string2(),
  billBase: number2(),
  addr: string2(),
  phone: string2(),
  area: string2().default(""),
  active: boolean2().default(true)
});
async function loadBranches(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, "branchesJson")).limit(1);
  const raw = rows[0]?.value;
  if (!raw)
    return DEFAULT_BRANCHES.map(withDemoBranchPhone);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const list = parsed.filter((b) => typeof b === "object" && b !== null && typeof b.name === "string" && typeof b.code === "string" && typeof b.billBase === "number");
      if (list.length > 0) {
        return list.map((b) => ({
          name: b.name,
          code: b.code,
          billBase: b.billBase,
          addr: typeof b.addr === "string" ? b.addr : "",
          phone: demoPhoneForBillBase(b.billBase),
          area: typeof b.area === "string" ? b.area : b.name,
          active: b.active !== false
        }));
      }
    }
  } catch {}
  return DEFAULT_BRANCHES.map(withDemoBranchPhone);
}
async function saveBranches(ctx, branches) {
  const db = ctx.db();
  const value = JSON.stringify(branches.map(withDemoBranchPhone));
  await db.insert(settings).values({ key: "branchesJson", value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
var branchAuth = {
  branchCode: string2().trim().min(1).max(10),
  token: string2().trim().min(1).max(200)
};
var printerSettingsSchema = object({
  printOn: boolean2(),
  autoPrint: boolean2(),
  printer: _enum(["thermal80", "thermal58", "a4", "a5", "letter"]),
  copies: number2().int().min(1).max(3),
  printerName: string2().trim().max(60),
  orientation: _enum(["portrait", "landscape"]),
  margin: _enum(["none", "small", "normal"]),
  fit: _enum(["fit", "width"]),
  color: _enum(["color", "bw"]),
  quality: _enum(["high", "standard"])
});
var DEFAULT_PRINTER_SETTINGS = {
  printOn: true,
  autoPrint: true,
  printer: "thermal80",
  copies: 1,
  printerName: "Lofty counter printer",
  orientation: "portrait",
  margin: "none",
  fit: "width",
  color: "bw",
  quality: "high"
};
async function loadPrinterSettings(ctx, branch) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, `printer:${branch.code}`)).limit(1);
  const raw = rows[0]?.value;
  if (!raw)
    return { ...DEFAULT_PRINTER_SETTINGS };
  try {
    const stored = JSON.parse(raw);
    if (!stored || typeof stored !== "object" || Array.isArray(stored))
      return { ...DEFAULT_PRINTER_SETTINGS };
    const merged = { ...DEFAULT_PRINTER_SETTINGS };
    for (const key of Object.keys(DEFAULT_PRINTER_SETTINGS)) {
      const field = printerSettingsSchema.shape[key].safeParse(stored[key]);
      if (field.success)
        merged[key] = field.data;
    }
    const parsed = printerSettingsSchema.safeParse(merged);
    if (parsed.success)
      return parsed.data;
  } catch {}
  return { ...DEFAULT_PRINTER_SETTINGS };
}
var branchTileKeySchema = _enum([
  "sitEat",
  "pickupOrder",
  "carPickup",
  "homeDelivery",
  "runningOrders",
  "pickupDashboard",
  "cancelBill",
  "payLaterSettle",
  "findOrder",
  "cashIn",
  "cashOut",
  "dailyInventory",
  "logoutBranch",
  "staffCheckIn",
  "branchSettings",
  "advanceOrder"
]);
var branchTileSettingsSchema = object({
  hidden: array(branchTileKeySchema).max(16),
  pickupDashboardDecided: boolean2().optional()
});
function cleanBranchTileSettings(settings2, decided = false) {
  const hidden = [...new Set(settings2.hidden)];
  const pickupDashboardDecided = decided || settings2.pickupDashboardDecided === true;
  if (!pickupDashboardDecided && !hidden.includes("pickupDashboard"))
    hidden.push("pickupDashboard");
  return { hidden, pickupDashboardDecided };
}
async function requirePickupDashboardOn(ctx, branch) {
  const settings2 = await loadBranchTileSettings(ctx, branch);
  if (settings2.hidden.includes("pickupDashboard"))
    throw new Error("Pickup Dashboard is turned off for this branch. Owner/Manager can turn it on in Branch Settings.");
}
async function loadBranchTileSettings(ctx, branch) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, `branchTiles:${branch.code}`)).limit(1);
  const raw = rows[0]?.value;
  if (!raw)
    return cleanBranchTileSettings({ hidden: [] });
  try {
    const stored = JSON.parse(raw);
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const known = new Set(branchTileKeySchema.options);
      const hidden = (Array.isArray(stored.hidden) ? stored.hidden : []).filter((k) => typeof k === "string" && known.has(k));
      return cleanBranchTileSettings({
        hidden,
        pickupDashboardDecided: stored.pickupDashboardDecided === true
      });
    }
  } catch {}
  return cleanBranchTileSettings({ hidden: [] });
}
async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function findBranch(ctx, code) {
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === code);
  if (!branch)
    throw new Error("Branch not found. Choose the branch again.");
  return branch;
}
async function storedPasswordHash(ctx, branch) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, `branchPw:${branch.code}`)).limit(1);
  return rows[0]?.value ?? null;
}
function demoPassword(branch) {
  return `lofty-${branch.code.toLowerCase()}`;
}
var MANAGER_DEMO_EMAIL = "manager@lofty.demo";
var MANAGER_DEMO_PHONE = "+973 3000 0001";
var ACCOUNTS_DEMO_EMAIL = "accounts@lofty.demo";
var ACCOUNTS_DEMO_PHONE = "+973 3000 0002";
var STORE_DEMO_EMAIL = "store@lofty.demo";
var STORE_DEMO_PHONE = "+973 3000 0003";
function demoBranchEmail(branch) {
  return `${branch.code.toLowerCase()}@lofty.demo`;
}
function demoBranchPhone(branch) {
  const series = Math.max(1, Math.round((branch.billBase - 1) / 1e5));
  return `+973 3100 ${String(series).padStart(4, "0")}`;
}
function normalizeEmail(value) {
  return value.trim().toLowerCase();
}
function normalizePhone(value) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00"))
    digits = digits.slice(2);
  if (digits.startsWith("973") && digits.length === 11) {
    digits = digits.slice(3);
  }
  return digits;
}
function identifierMatches(identifier, email, phone) {
  const id = identifier.trim();
  if (!id)
    return false;
  if (id.includes("@")) {
    return !!email && normalizeEmail(id) === normalizeEmail(email);
  }
  const given = normalizePhone(id);
  return given.length >= 7 && !!phone && given === normalizePhone(phone);
}
async function storedSetting(ctx, key) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0]?.value ?? "";
}
async function saveSetting(ctx, key, value) {
  const db = ctx.db();
  if (!value) {
    await db.delete(settings).where(eq(settings.key, key));
    return;
  }
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
async function claimShiftOnce(ctx, key) {
  const db = ctx.db();
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  await db.delete(settings).where(and(sql`key LIKE 'shiftClaim:%'`, sql`value < ${cutoff}`));
  const inserted = await db.insert(settings).values({ key, value: new Date().toISOString() }).onConflictDoNothing().returning({ key: settings.key });
  return inserted.length > 0;
}
async function releaseShiftClaim(ctx, key) {
  const db = ctx.db();
  await db.delete(settings).where(eq(settings.key, key));
}
async function loadDataEpoch(ctx) {
  const existing = await storedSetting(ctx, "dataEpoch");
  if (existing)
    return existing;
  const epoch = `epoch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  await saveSetting(ctx, "dataEpoch", epoch);
  return epoch;
}
function validateLoginIdentity(emailRaw, phoneRaw) {
  const email = normalizeEmail(emailRaw);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a correct Gmail address, e.g. name@gmail.com.");
  }
  let phone = "";
  const rawPhone = phoneRaw.trim();
  if (rawPhone) {
    let digits = rawPhone.replace(/\D/g, "");
    if (digits.startsWith("00"))
      digits = digits.slice(2);
    if (digits.length === 8)
      digits = `973${digits}`;
    if (digits.length < 8 || digits.length > 15) {
      throw new Error("Enter a correct phone number, e.g. +973 3333 3333.");
    }
    phone = digits.startsWith("973") && digits.length === 11 ? `+973 ${digits.slice(3, 7)} ${digits.slice(7)}` : `+${digits}`;
  }
  if (!email && !phone) {
    throw new Error("Enter a Gmail address, a phone number, or both.");
  }
  return { email, phone };
}
var LOGIN_WRONG = "Gmail / phone number or password is wrong. Try again.";
async function demoSessionToken(branch) {
  const demoHash = await sha256(`lofty-pos:${branch.code}:${demoPassword(branch)}`);
  return sha256(`lofty-session:${branch.code}:${demoHash}`);
}
async function sessionToken(ctx, branch) {
  const hash = await storedPasswordHash(ctx, branch);
  if (!hash)
    return demoSessionToken(branch);
  return sha256(`lofty-session:${branch.code}:${hash}`);
}
async function requireBranch(ctx, branchCode, token) {
  const branch = await findBranch(ctx, branchCode);
  if (!branch.active) {
    throw new Error("This branch is closed. Login is off for this branch — the manager can open it again in Shop Settings.");
  }
  if (!await branchAuthKind(ctx, branch, token)) {
    throw new Error("Branch login has expired. Log in again.");
  }
  return branch;
}
async function billWithLines(ctx, billId) {
  const db = ctx.db();
  const rows = await db.select().from(bills).where(eq(bills.id, billId)).limit(1);
  const bill = rows[0];
  if (!bill)
    throw new Error("Order not found.");
  const lines = await db.select().from(billLines).where(eq(billLines.billId, billId)).orderBy(asc(billLines.id));
  return toBill(bill, lines);
}
function recipeBaseMilli(quantityMilli, unit) {
  if (unit === "kg")
    return { baseUnit: "g", baseMilli: quantityMilli * 1000 };
  if (unit === "litre")
    return { baseUnit: "ml", baseMilli: quantityMilli * 1000 };
  if (unit === "ml")
    return { baseUnit: "ml", baseMilli: quantityMilli };
  if (unit === "pcs")
    return { baseUnit: "pcs", baseMilli: quantityMilli };
  return { baseUnit: "g", baseMilli: quantityMilli };
}
async function snapshotIngredientUsage(ctx, billId, branchCode) {
  const db = ctx.db();
  const existing = await db.select({ id: billIngredientUsage.id }).from(billIngredientUsage).where(eq(billIngredientUsage.billId, billId)).limit(1);
  if (existing[0])
    return;
  const lines = await db.select().from(billLines).where(eq(billLines.billId, billId));
  if (lines.length === 0)
    return;
  const recipes = await db.select().from(itemIngredients).orderBy(asc(itemIngredients.itemId), asc(itemIngredients.sort), asc(itemIngredients.id));
  if (recipes.length === 0)
    return;
  const recipeByItem = new Map;
  for (const row of recipes) {
    const list = recipeByItem.get(row.itemId) ?? [];
    list.push(row);
    recipeByItem.set(row.itemId, list);
  }
  const items2 = await db.select().from(items);
  const itemById = new Map(items2.map((i) => [i.id, i]));
  const resolveItem = (line) => {
    if (line.itemId > 0 && itemById.has(line.itemId))
      return itemById.get(line.itemId);
    const baseName = line.name.split(" (")[0]?.trim().toLowerCase() ?? "";
    const matches = items2.filter((i) => i.name.trim().toLowerCase() === baseName);
    return matches.find((i) => recipeByItem.has(i.id)) ?? matches[0];
  };
  const agg = new Map;
  for (const line of lines) {
    const item = resolveItem(line);
    if (!item)
      continue;
    const recipe = recipeByItem.get(item.id);
    if (!recipe || line.qty <= 0)
      continue;
    for (const row of recipe) {
      if (row.quantityMilli <= 0 || !row.name.trim())
        continue;
      const { baseUnit, baseMilli } = recipeBaseMilli(row.quantityMilli, row.unit);
      const key = `${item.id}|${row.name.trim().toLowerCase()}|${baseUnit}`;
      const current = agg.get(key) ?? {
        itemId: item.id,
        itemName: item.name,
        ingredientName: row.name.trim(),
        baseUnit,
        usageBaseMilli: 0
      };
      current.usageBaseMilli += baseMilli * line.qty;
      agg.set(key, current);
    }
  }
  const qtyByItem = new Map;
  for (const line of lines) {
    const item = resolveItem(line);
    if (item)
      qtyByItem.set(item.id, (qtyByItem.get(item.id) ?? 0) + line.qty);
  }
  const rows = [...agg.values()].map((row) => ({
    billId,
    branchCode,
    itemId: row.itemId,
    itemName: row.itemName,
    itemQty: qtyByItem.get(row.itemId) ?? 0,
    ingredientName: row.ingredientName,
    baseUnit: row.baseUnit,
    usageBaseMilli: row.usageBaseMilli
  }));
  if (rows.length > 0) {
    await db.insert(billIngredientUsage).values(rows);
  }
}
var BH_OFFSET_MS = 3 * 60 * 60 * 1000;
function bahrainDayStart(daysAgo) {
  const nowBh = new Date(Date.now() + BH_OFFSET_MS);
  const startBh = Date.UTC(nowBh.getUTCFullYear(), nowBh.getUTCMonth(), nowBh.getUTCDate() - daysAgo);
  return new Date(startBh - BH_OFFSET_MS);
}
function bahrainDayKey(d) {
  return new Date(d.getTime() + BH_OFFSET_MS).toISOString().slice(0, 10);
}
function salesShiftOfDate(d) {
  const hour = new Date(d.getTime() + BH_OFFSET_MS).getUTCHours();
  return hour >= 6 && hour < 18 ? "morning" : "night";
}
function billSalesShift(row) {
  if (row.shift === "morning" || row.shift === "night")
    return row.shift;
  if (row.status === "paid" || row.status === "void")
    return salesShiftOfDate(row.closedAt ?? row.createdAt);
  return "";
}
function paidBillSalesShift(row) {
  const shift = billSalesShift(row);
  return shift === "night" ? "night" : "morning";
}
var clientCreatedAtField = string2().trim().max(40).default("");
function clientDate(value) {
  const now = new Date;
  if (!value)
    return now;
  const d = new Date(value);
  if (Number.isNaN(d.getTime()))
    return now;
  if (d.getTime() > now.getTime() + 5 * 60 * 1000)
    return now;
  if (d.getTime() < now.getTime() - 31 * 24 * 60 * 60 * 1000)
    return now;
  return d;
}
var clientRefField = string2().trim().max(80).default("");
async function storedClientRefResult(ctx, action, clientRef) {
  if (!clientRef)
    return null;
  const db = ctx.db();
  const rows = await db.select().from(processedClientRefs).where(and(eq(processedClientRefs.action, action), eq(processedClientRefs.clientRef, clientRef))).limit(1);
  const row = rows[0];
  if (!row || !row.resultJson)
    return null;
  try {
    return JSON.parse(row.resultJson);
  } catch {
    return null;
  }
}
async function saveClientRefResult(ctx, action, clientRef, result) {
  if (!clientRef)
    return;
  const db = ctx.db();
  await db.insert(processedClientRefs).values({ action, clientRef, resultJson: JSON.stringify(result) }).onConflictDoNothing();
  await db.delete(processedClientRefs).where(lt(processedClientRefs.createdAt, new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)));
}
function nextOneAmAfter(from) {
  const fromBh = new Date(from.getTime() + BH_OFFSET_MS);
  let oneAmBh = Date.UTC(fromBh.getUTCFullYear(), fromBh.getUTCMonth(), fromBh.getUTCDate(), 1);
  if (oneAmBh <= fromBh.getTime())
    oneAmBh += 24 * 60 * 60 * 1000;
  return new Date(oneAmBh - BH_OFFSET_MS);
}
async function branchBillsHiddenUntilMs(ctx, branch, billRows, now = new Date) {
  const db = ctx.db();
  const cashOuts = await db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(asc(cashSummaries.id));
  if (cashOuts.length === 0)
    return 0;
  const cashIns = await db.select().from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(asc(cashMovements.id));
  const effectiveMs = (r) => (r.closedAt ?? r.createdAt).getTime();
  let hiddenUntilMs = 0;
  let segmentStartMs = 0;
  for (const cashOut of cashOuts) {
    const cashOutMs = cashOut.createdAt.getTime();
    const firstCashIn = cashIns.find((m) => m.createdAt.getTime() > segmentStartMs && m.createdAt.getTime() <= cashOutMs);
    const segmentBills = billRows.filter((r) => effectiveMs(r) > segmentStartMs && effectiveMs(r) <= cashOutMs);
    const shiftStart = firstCashIn ? firstCashIn.createdAt : segmentBills.length > 0 ? new Date(Math.min(...segmentBills.map(effectiveMs))) : cashOut.createdAt;
    const hideAtMs = Math.max(cashOutMs, nextOneAmAfter(shiftStart).getTime());
    if (now.getTime() >= hideAtMs) {
      hiddenUntilMs = Math.max(hiddenUntilMs, cashOutMs);
    }
    segmentStartMs = cashOutMs;
  }
  return hiddenUntilMs;
}
var shiftCodeBundleSchema = object({
  morningHash: string2(),
  nightHash: string2(),
  morningDemoCode: string2(),
  nightDemoCode: string2(),
  shopLogoutEnabled: boolean2(),
  shopLogoutHash: string2()
});
var shiftStatusSchema = object({
  unlocked: boolean2(),
  lastCashInAt: string2().nullable(),
  lastCashInFils: number2(),
  lastCashOutAt: string2().nullable(),
  shiftPending: boolean2(),
  shiftSalesFils: number2(),
  shiftBills: number2(),
  pinHash: string2(),
  shiftCodes: shiftCodeBundleSchema
});
async function loadShiftStatus(ctx, branch) {
  const db = ctx.db();
  const [lastInRows, lastOutRows, pinHash, shiftCodes] = await Promise.all([
    db.select().from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(desc(cashMovements.id)).limit(1),
    db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1),
    workerPinHash(ctx, branch),
    shiftCodeBundle(ctx)
  ]);
  const lastIn = lastInRows[0];
  const lastOut = lastOutRows[0];
  const afterCashOut = !!lastIn && (!lastOut || lastIn.createdAt.getTime() > lastOut.createdAt.getTime());
  let shiftSalesFils = 0;
  let shiftBills = 0;
  if (afterCashOut) {
    const sinceMs = lastOut ? lastOut.createdAt.getTime() : 0;
    const [agg] = await db.select({
      sales: sql`coalesce(sum(${bills.totalFils}), 0)`,
      n: sql`count(*)`
    }).from(bills).where(and(eq(bills.branchCode, branch.code), eq(bills.status, "paid"), sql`coalesce(${bills.closedAt}, ${bills.createdAt}) > ${sinceMs}`));
    shiftSalesFils = agg?.sales ?? 0;
    shiftBills = agg?.n ?? 0;
  }
  return {
    unlocked: afterCashOut,
    lastCashInAt: lastIn ? lastIn.createdAt.toISOString() : null,
    lastCashInFils: lastIn?.amountFils ?? 0,
    lastCashOutAt: lastOut ? lastOut.createdAt.toISOString() : null,
    shiftPending: afterCashOut,
    shiftSalesFils,
    shiftBills,
    pinHash,
    shiftCodes
  };
}
async function shiftIsOpen(ctx, branch) {
  const db = ctx.db();
  const [lastInRows, lastOutRows] = await Promise.all([
    db.select({ createdAt: cashMovements.createdAt }).from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(desc(cashMovements.id)).limit(1),
    db.select({ createdAt: cashSummaries.createdAt }).from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1)
  ]);
  const lastIn = lastInRows[0];
  const lastOut = lastOutRows[0];
  return !!lastIn && (!lastOut || lastIn.createdAt.getTime() > lastOut.createdAt.getTime());
}
async function requireCashIn(ctx, branch) {
  if (!await shiftIsOpen(ctx, branch)) {
    throw new Error("Cash In first.");
  }
}
async function requireCashOutShift(ctx, branch) {
  if (!await shiftIsOpen(ctx, branch)) {
    throw new Error("Cash In first.");
  }
}
async function shiftWasOpenAt(ctx, branch, at) {
  const db = ctx.db();
  const atMs = at.getTime();
  const [inRows, outRows] = await Promise.all([
    db.select({ createdAt: cashMovements.createdAt }).from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(desc(cashMovements.createdAt)).limit(20),
    db.select({ createdAt: cashSummaries.createdAt }).from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.createdAt)).limit(20)
  ]);
  const lastIn = inRows.find((r) => r.createdAt.getTime() <= atMs + 5 * 60 * 1000);
  if (!lastIn)
    return false;
  const lastOutBefore = outRows.find((r) => r.createdAt.getTime() <= atMs);
  return !lastOutBefore || lastIn.createdAt.getTime() > lastOutBefore.createdAt.getTime();
}
async function plausibleOfflineCashOutStamp(ctx, branch, value) {
  if (!value)
    return false;
  const at = new Date(value);
  if (Number.isNaN(at.getTime()))
    return false;
  const now = Date.now();
  if (at.getTime() > now + 2 * 60 * 1000)
    return false;
  if (at.getTime() < now - 31 * 24 * 60 * 60 * 1000)
    return false;
  return shiftWasOpenAt(ctx, branch, at);
}
async function requireCashInForEntry(ctx, branch, clientCreatedAt) {
  if (await shiftIsOpen(ctx, branch))
    return;
  if (clientCreatedAt && await shiftWasOpenAt(ctx, branch, clientDate(clientCreatedAt)))
    return;
  throw new Error("Cash In first.");
}
function replayStampPlausible(clientCreatedAt, clientRef) {
  if (!clientRef || !clientCreatedAt)
    return false;
  const at = new Date(clientCreatedAt);
  if (Number.isNaN(at.getTime()))
    return false;
  const now = Date.now();
  if (at.getTime() > now + 5 * 60 * 1000)
    return false;
  if (at.getTime() < now - 31 * 24 * 60 * 60 * 1000)
    return false;
  return true;
}
async function cashEntryGate(ctx, branch, clientCreatedAt, clientRef) {
  if (await shiftIsOpen(ctx, branch))
    return true;
  if (clientCreatedAt && await shiftWasOpenAt(ctx, branch, clientDate(clientCreatedAt)))
    return true;
  if (replayStampPlausible(clientCreatedAt, clientRef))
    return false;
  throw new Error("Cash In first.");
}
async function logOfflineEntryReview(ctx, branch, title, detail) {
  await logSecurityEvent(ctx, {
    kind: "offline_bill_review",
    role: "branch",
    branchCode: branch.code,
    title,
    detail
  });
}
async function requireBranchForCashReplay(ctx, branchCode, token, clientCreatedAt, clientRef) {
  try {
    return await requireBranch(ctx, branchCode, token);
  } catch (e) {
    if (replayStampPlausible(clientCreatedAt, clientRef) && await managerAuthKind(ctx, token)) {
      const branch = await findBranch(ctx, branchCode);
      if (branch.active)
        return branch;
    }
    throw e;
  }
}
async function requireBranchForVoidReplay(ctx, branchCode, token, clientCreatedAt, billClientRef) {
  try {
    return {
      branch: await requireBranch(ctx, branchCode, token),
      managerRestore: false
    };
  } catch (e) {
    if (replayStampPlausible(clientCreatedAt, billClientRef) && await managerAuthKind(ctx, token)) {
      const branch = await findBranch(ctx, branchCode);
      if (branch.active)
        return { branch, managerRestore: true };
    }
    throw e;
  }
}
var DEFAULT_WORKER_PIN = "123";
var iteratedHashCache = new Map;
function iteratedHash(cacheKey, first, code) {
  let cached = iteratedHashCache.get(cacheKey);
  if (!cached) {
    if (iteratedHashCache.size >= 128)
      iteratedHashCache.clear();
    cached = (async () => {
      let hash = await sha256(first);
      for (let i = 0;i < 1e4; i++)
        hash = await sha256(`${hash}:${code}`);
      return hash;
    })();
    iteratedHashCache.set(cacheKey, cached);
  }
  return cached;
}
async function workerPinHashV2(branchCode, pin) {
  return iteratedHash(`pin:${branchCode}:${await sha256(pin)}`, `lofty-pos:worker-pin-v2:${branchCode}:${pin}`, pin);
}
var DEFAULT_PIN_HASHES = {
  ZAL: "9284c8ee1b3fa095bc881b1e54adc800861de49f63dd6db9c24992fd45515397",
  HOO: "722c59045795c0a558697cea140b4c200c205fdaedf3a4789abcf5a7fee340ab",
  SHA: "9a2ef2ebf317528ce053acef19f0cb685e6111d098de23229a918afbed48e813",
  JAN: "e2c714494c636d6f490c05042a6ff7bcd422d569183af911cdcb96f8ab8b5b13",
  RIF: "151836497ac2a82dbcb82445cd247e37f25cfd1efdf0ab4624fe9f7b9d2827a4",
  GAL: "e2c439db190c249ba4f9bf721040ad7a7421c1a2e82b96e5eabdd1ee0772fce9",
  ARD: "263ac02abfe7b11ad4eb6df0ee56a24bd2154e44d3ef1fdeec66fa0a92169078",
  SAL: "b77c224b1867db854a1c5ee56f3e21e1d1141cf04d2e73bae15ede8173276918",
  HID: "764bcdf1ae1e107380ad279806a0fbf6c0a25362408c3a69a2cb17ddc434e62d",
  SLC: "ea423b9bd0a9829f46274651a007c27e302416e054af88daebdb881579081927",
  HAM: "5de78b2b3b9fbbf155d5329a2532c7b63350655cf19c6cdc52131c74261d0bcd",
  UNI: "40a3a4835df0a80f3c2941ecc1eb50cef792ba08be1290b9ad31646fa90ee61a"
};
function defaultWorkerPinHash(branchCode) {
  const known = DEFAULT_PIN_HASHES[branchCode];
  if (known)
    return Promise.resolve(known);
  return workerPinHashV2(branchCode, DEFAULT_WORKER_PIN);
}
async function workerPinHash(ctx, branch) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, `workerPin:${branch.code}`)).limit(1);
  if (rows[0]?.value)
    return rows[0].value;
  return defaultWorkerPinHash(branch.code);
}
async function checkWorkerPin(ctx, branch, pin) {
  if (!pin)
    return false;
  const stored = await workerPinHash(ctx, branch);
  if (await workerPinHashV2(branch.code, pin) === stored)
    return true;
  const legacy = await sha256(`lofty-pos:worker-pin:${branch.code}:${pin}`);
  return legacy === stored;
}
var BRANCH_CODE_LABELS = {
  morning: "Morning Shift Code",
  night: "Night Shift Code",
  manager: "Manager Code",
  logout: "Shop Logout Code"
};
var BRANCH_CODE_DEMO = {
  morning: "123",
  night: "321",
  manager: "2007",
  logout: "456"
};
var BRANCH_CODE_KEYS = {
  morning: "morningShiftCodeHash",
  night: "nightShiftCodeHash",
  manager: "managerCodeHash",
  logout: "shopLogoutCodeHash"
};
var BRANCH_CODE_VALUE_KEYS = {
  morning: "morningShiftCodeValue",
  night: "nightShiftCodeValue",
  manager: "managerCodeValue",
  logout: "shopLogoutCodeValue"
};
async function branchCodeHash(kind, code) {
  return iteratedHash(`code:${kind}:${await sha256(code)}`, `lofty-pos:branch-code-v1:${kind}:${code}`, code);
}
var DEMO_BRANCH_CODE_HASHES = {
  morning: "6a3e3aa1eaae8cb5cd9d337ffb23c3de1087fcc3d079e871efc59ae904806eb5",
  night: "83ea7e5848313e91261a949e15368064fe00eaabf1aec8e7c4d2e980b1350015",
  manager: "49763436ebd69605bef18f24925afea3c21145df77d51403bcebfcb85b4802d5",
  logout: "66a67c4ea9764a4422c0aecadcd943c04f2aff408697de4048f346deb4669436"
};
function demoBranchCodeHash(kind) {
  return Promise.resolve(DEMO_BRANCH_CODE_HASHES[kind]);
}
async function storedBranchCodeHash(ctx, kind) {
  const value = await securitySetting(ctx, BRANCH_CODE_KEYS[kind]);
  return value || null;
}
async function effectiveBranchCodeHash(ctx, kind) {
  return await storedBranchCodeHash(ctx, kind) ?? demoBranchCodeHash(kind);
}
async function branchCodeDemoActive(ctx, kind) {
  return await effectiveBranchCodeHash(ctx, kind) === await demoBranchCodeHash(kind);
}
async function currentBranchCodeValue(ctx, kind) {
  if (await branchCodeDemoActive(ctx, kind))
    return BRANCH_CODE_DEMO[kind];
  return securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind]);
}
var CLEAR_NOTIFICATIONS_VALUE_KEY = "clearNotificationsPasswordValue";
var LOGIN_PASSWORD_VALUE_KEYS = {
  manager: "managerPasswordValue",
  accounts: "accountsPasswordValue",
  store: "storePasswordValue"
};
function approvalCodeValueKey(kind) {
  return `approvalCodeValue:${kind}`;
}
async function currentManagerPasswordValue(ctx) {
  if (!await storedManagerPasswordHash(ctx))
    return MANAGER_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager);
}
async function currentAccountsPasswordValue(ctx) {
  if (!await storedAccountsPasswordHash(ctx))
    return ACCOUNTS_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.accounts);
}
async function currentStorePasswordValue(ctx) {
  if (!await storedStorePasswordHash(ctx))
    return STORE_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.store);
}
async function currentClearNotificationsPasswordValue(ctx) {
  if (await storedClearNotificationsPasswordHash(ctx))
    return securitySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY);
  return currentManagerPasswordValue(ctx);
}
async function currentApprovalCodeValue(ctx, kind) {
  if (await storedApprovalCodeHash(ctx, kind))
    return securitySetting(ctx, approvalCodeValueKey(kind));
  return currentBranchCodeValue(ctx, "manager");
}
async function ensureCurrentCodeValues(ctx) {
  const reset = [];
  for (const kind of ["morning", "night", "manager", "logout"]) {
    const hash = await storedBranchCodeHash(ctx, kind);
    if (!hash) {
      if (await securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind]))
        await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind], "");
      continue;
    }
    if (await branchCodeDemoActive(ctx, kind))
      continue;
    if (await securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind]))
      continue;
    await saveSecuritySetting(ctx, BRANCH_CODE_KEYS[kind], "");
    await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind], "");
    reset.push(BRANCH_CODE_LABELS[kind]);
    await logSecurityEvent(ctx, {
      kind: "code_changed",
      role: "manager",
      title: `${BRANCH_CODE_LABELS[kind]} reset to demo code`,
      detail: `This code was set before its current value could show in My Account, so it was reset to the demo code ${BRANCH_CODE_DEMO[kind]}. Current ${BRANCH_CODE_LABELS[kind]}: ${BRANCH_CODE_DEMO[kind]}.`
    });
  }
  for (const kind of ["void", "cancel", "cashout"]) {
    const hash = await storedApprovalCodeHash(ctx, kind);
    if (!hash) {
      if (await securitySetting(ctx, approvalCodeValueKey(kind)))
        await saveSecuritySetting(ctx, approvalCodeValueKey(kind), "");
      continue;
    }
    if (await securitySetting(ctx, approvalCodeValueKey(kind)))
      continue;
    await saveSetting(ctx, `managerCode:${kind}`, "");
    await saveSecuritySetting(ctx, approvalCodeValueKey(kind), "");
    reset.push(`${APPROVAL_KIND_LABELS[kind]} Code`);
    await logSecurityEvent(ctx, {
      kind: "code_changed",
      role: "manager",
      title: `${APPROVAL_KIND_LABELS[kind]} code reset`,
      detail: "This separate code was set before its current value could show in My Account, so it was removed. The Manager Code / manager password approves this job again and shows as the current code."
    });
  }
  if (await storedClearNotificationsPasswordHash(ctx) && !await securitySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY)) {
    await saveSetting(ctx, "clearNotificationsPassword", "");
    await saveSecuritySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY, "");
    reset.push("Clear Notifications Password");
    await logSecurityEvent(ctx, {
      kind: "password_changed",
      role: "manager",
      title: "Clear Notifications password reset",
      detail: "This password was set before its current value could show in My Account, so it was removed. Clear Notifications asks for the manager password again and that password shows as the current password."
    });
  }
  if (reset.length)
    ctx.invalidateQueries();
  return reset;
}
async function checkBranchCode(ctx, kind, code) {
  if (!code)
    return false;
  return await branchCodeHash(kind, code) === await effectiveBranchCodeHash(ctx, kind);
}
async function checkManagerCode(ctx, code) {
  return checkBranchCode(ctx, "manager", code);
}
function shiftCodeKindAt(at) {
  return salesShiftOfDate(at);
}
async function checkShiftCodeAt(ctx, code, at) {
  return checkBranchCode(ctx, shiftCodeKindAt(at), code);
}
async function shopLogoutCodeEnabled(ctx) {
  return await securitySetting(ctx, "shopLogoutCodeEnabled") === "1";
}
async function shiftCodeBundle(ctx) {
  const [morningHash, nightHash, shopLogoutHash, shopLogoutEnabled] = await Promise.all([
    effectiveBranchCodeHash(ctx, "morning"),
    effectiveBranchCodeHash(ctx, "night"),
    effectiveBranchCodeHash(ctx, "logout"),
    shopLogoutCodeEnabled(ctx)
  ]);
  return {
    morningHash,
    nightHash,
    morningDemoCode: "",
    nightDemoCode: "",
    shopLogoutEnabled,
    shopLogoutHash
  };
}
var MANAGER_SETUP_CODE_HASH = "36d9cce0fae4f0be8fc3394f119e0e277857b0ff583e1bcfdd778bd0e9eccc6f";
async function storedManagerPasswordHash(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, "managerPassword")).limit(1);
  return rows[0]?.value ?? null;
}
var MANAGER_DEMO_PASSWORD = "lofty-manager";
async function effectiveManagerPasswordHash(ctx) {
  const stored = await storedManagerPasswordHash(ctx);
  if (stored)
    return stored;
  return sha256(`lofty-pos:manager-password:${MANAGER_DEMO_PASSWORD}`);
}
async function checkManagerPassword(ctx, password) {
  if (!password)
    return false;
  const given = await sha256(`lofty-pos:manager-password:${password}`);
  return given === await effectiveManagerPasswordHash(ctx);
}
async function storedClearNotificationsPasswordHash(ctx) {
  const value = await storedSetting(ctx, "clearNotificationsPassword");
  return value || null;
}
async function checkClearNotificationsPassword(ctx, password) {
  if (!password)
    return false;
  const stored = await storedClearNotificationsPasswordHash(ctx);
  if (!stored)
    return checkManagerPassword(ctx, password);
  const given = await sha256(`lofty-pos:clear-notifications-password:${password}`);
  return given === stored;
}
async function clearNotificationsPasswordOn(ctx) {
  return await storedSetting(ctx, "clearNotificationsPasswordOn") === "1";
}
async function managerSessionToken(ctx) {
  const hash = await effectiveManagerPasswordHash(ctx);
  return sha256(`lofty-manager-session:${hash}`);
}
async function requireManager(ctx, token) {
  if (!await managerAuthKind(ctx, token)) {
    throw new Error("Manager login has expired. Log in again.");
  }
}
var ACCOUNTS_DEMO_PASSWORD = "lofty-accounts";
async function storedAccountsPasswordHash(ctx) {
  const value = await storedSetting(ctx, "accountsPassword");
  return value || null;
}
async function effectiveAccountsPasswordHash(ctx) {
  const stored = await storedAccountsPasswordHash(ctx);
  if (stored)
    return stored;
  return sha256(`lofty-pos:accounts-password:${ACCOUNTS_DEMO_PASSWORD}`);
}
async function checkAccountsPassword(ctx, password) {
  if (!password)
    return false;
  const given = await sha256(`lofty-pos:accounts-password:${password}`);
  return given === await effectiveAccountsPasswordHash(ctx);
}
async function accountsSessionToken(ctx) {
  const hash = await effectiveAccountsPasswordHash(ctx);
  return sha256(`lofty-accounts-session:${hash}`);
}
async function requireAccounts(ctx, token) {
  if (!await accountsAuthKind(ctx, token)) {
    throw new Error("Accounts login has expired. Log in again.");
  }
}
async function requireFinance(ctx, token) {
  if (await managerAuthKind(ctx, token) || await accountsAuthKind(ctx, token)) {
    return;
  }
  throw new Error("Login has expired. Log in again.");
}
var STORE_DEMO_PASSWORD = "lofty-store";
async function storedStorePasswordHash(ctx) {
  const value = await storedSetting(ctx, "storePassword");
  return value || null;
}
async function effectiveStorePasswordHash(ctx) {
  const stored = await storedStorePasswordHash(ctx);
  if (stored)
    return stored;
  return sha256(`lofty-pos:store-password:${STORE_DEMO_PASSWORD}`);
}
async function checkStorePassword(ctx, password) {
  if (!password)
    return false;
  const given = await sha256(`lofty-pos:store-password:${password}`);
  return given === await effectiveStorePasswordHash(ctx);
}
async function storeSessionToken(ctx) {
  const hash = await effectiveStorePasswordHash(ctx);
  return sha256(`lofty-store-session:${hash}`);
}
async function isStoreToken(ctx, token) {
  return await storeAuthKind(ctx, token) !== null;
}
async function isManagerToken(ctx, token) {
  return await managerAuthKind(ctx, token) !== null;
}
async function requireStore(ctx, token) {
  if (!await isStoreToken(ctx, token)) {
    throw new Error("Store Keeper login has expired. Log in again.");
  }
}
async function requireStoreOrManager(ctx, token) {
  if (await isManagerToken(ctx, token))
    return "manager";
  if (await isStoreToken(ctx, token))
    return "store";
  throw new Error("Login has expired. Log in again.");
}
async function requireStoreOrFinance(ctx, token) {
  if (await isStoreToken(ctx, token))
    return;
  await requireFinance(ctx, token);
}
var SECURITY_ROLE_LABELS = {
  manager: "Owner / Manager",
  accounts: "Accounts",
  store: "Store Keeper",
  branch: "Branch"
};
var LOGIN_MAX_FAILURES = 5;
var LOGIN_LOCK_MINUTES = 15;
var SESSION_TTL_MS = {
  manager: 100 * 365 * 24 * 60 * 60 * 1000,
  accounts: 100 * 365 * 24 * 60 * 60 * 1000,
  store: 100 * 365 * 24 * 60 * 60 * 1000,
  branch: 100 * 365 * 24 * 60 * 60 * 1000
};
async function logSecurityEvent(ctx, event) {
  try {
    const db = ctx.db();
    await db.insert(securityEvents).values({
      kind: event.kind,
      role: event.role,
      branchCode: event.branchCode ?? "",
      title: event.title.slice(0, 160),
      detail: (event.detail ?? "").slice(0, 400)
    });
  } catch {}
}
function maskIdentifier(identifier) {
  const id = identifier.trim();
  if (!id)
    return "";
  if (id.includes("@")) {
    const [name = "", domain = ""] = id.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
  }
  const digits = id.replace(/\D/g, "");
  return digits.length >= 3 ? `***${digits.slice(-3)}` : "***";
}
async function securitySetting(ctx, key) {
  const db = ctx.db();
  const rows = await db.select().from(securityState).where(eq(securityState.key, key)).limit(1);
  return rows[0]?.value ?? "";
}
async function saveSecuritySetting(ctx, key, value) {
  const db = ctx.db();
  if (!value) {
    await db.delete(securityState).where(eq(securityState.key, key));
    return;
  }
  await db.insert(securityState).values({ key, value }).onConflictDoUpdate({ target: securityState.key, set: { value } });
}
async function managerAutoLockMinutes(ctx) {
  return 0;
}
async function managerTwoFactorEnabled(ctx) {
  return await securitySetting(ctx, "totpEnabled") === "1";
}
function loginAttemptKey(role, branchCode = "") {
  return role === "branch" ? `branch:${branchCode}` : role;
}
async function loginLockRemainingMs(ctx, key) {
  const db = ctx.db();
  const rows = await db.select().from(loginAttempts).where(eq(loginAttempts.attemptKey, key)).limit(1);
  const lockedUntil = rows[0]?.lockedUntil;
  if (!lockedUntil)
    return 0;
  return Math.max(0, lockedUntil.getTime() - Date.now());
}
function loginLockedMessage(remainingMs) {
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `Too many wrong attempts. Login is locked for security — try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
async function requireLoginNotLocked(ctx, key) {
  const remaining = await loginLockRemainingMs(ctx, key);
  if (remaining > 0)
    throw new Error(loginLockedMessage(remaining));
}
async function recordLoginFailure(ctx, args) {
  const key = loginAttemptKey(args.role, args.branchCode ?? "");
  const db = ctx.db();
  const rows = await db.select().from(loginAttempts).where(eq(loginAttempts.attemptKey, key)).limit(1);
  const now = new Date;
  const failures = (rows[0]?.failures ?? 0) + 1;
  const locksNow = failures >= LOGIN_MAX_FAILURES;
  const lockedUntil = locksNow ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60000) : rows[0]?.lockedUntil ?? null;
  const values = {
    attemptKey: key,
    failures: locksNow ? 0 : failures,
    lockedUntil,
    lastFailedAt: now,
    updatedAt: now
  };
  await db.insert(loginAttempts).values(values).onConflictDoUpdate({
    target: loginAttempts.attemptKey,
    set: values
  });
  const where = args.branchName ? `Lofty ${args.branchName} Branch` : SECURITY_ROLE_LABELS[args.role];
  await logSecurityEvent(ctx, {
    kind: "login_failed",
    role: args.role,
    branchCode: args.branchCode ?? "",
    title: `Failed ${where} login`,
    detail: args.twoFactor ? `Wrong two-factor code · ${maskIdentifier(args.identifier)}` : `Wrong Gmail / phone or password · ${maskIdentifier(args.identifier)}`
  });
  if (locksNow) {
    await logSecurityEvent(ctx, {
      kind: "login_locked",
      role: args.role,
      branchCode: args.branchCode ?? "",
      title: `${where} login locked`,
      detail: `${LOGIN_MAX_FAILURES} wrong attempts — login locked for ${LOGIN_LOCK_MINUTES} minutes.`
    });
    return LOGIN_LOCK_MINUTES * 60000;
  }
  return 0;
}
async function recordLoginSuccess(ctx, role, branchCode = "") {
  const db = ctx.db();
  await db.delete(loginAttempts).where(eq(loginAttempts.attemptKey, loginAttemptKey(role, branchCode)));
}
function randomHex(bytes) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sessionSigningKey(ctx, role, branchCode) {
  if (role === "manager")
    return effectiveManagerPasswordHash(ctx);
  if (role === "accounts")
    return effectiveAccountsPasswordHash(ctx);
  if (role === "store")
    return effectiveStorePasswordHash(ctx);
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === branchCode);
  if (!branch)
    return null;
  const stored = await storedPasswordHash(ctx, branch);
  if (stored)
    return stored;
  return sha256(`lofty-pos:${branch.code}:${demoPassword(branch)}`);
}
var SESSION_ROLE_CODE = {
  manager: "m",
  accounts: "a",
  store: "s",
  branch: "b"
};
async function signedSessionToken(ctx, role, branchCode) {
  const nonce = randomHex(12);
  const key = await sessionSigningKey(ctx, role, branchCode) ?? "";
  const sig = (await sha256(`lofty-s2:${key}:${role}:${branchCode}:${nonce}`)).slice(0, 40);
  return `s2.${SESSION_ROLE_CODE[role]}.${branchCode || "-"}.${nonce}.${sig}`;
}
async function verifySignedSessionToken(ctx, token) {
  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== "s2")
    return null;
  const role = Object.keys(SESSION_ROLE_CODE).find((r) => SESSION_ROLE_CODE[r] === parts[1]);
  if (!role)
    return null;
  const branchCode = parts[2] === "-" ? "" : parts[2] ?? "";
  if (role === "branch" && !branchCode)
    return null;
  if (role !== "branch" && branchCode)
    return null;
  const nonce = parts[3] ?? "";
  const sig = parts[4] ?? "";
  if (!/^[0-9a-f]{24}$/.test(nonce) || !/^[0-9a-f]{40}$/.test(sig))
    return null;
  const key = await sessionSigningKey(ctx, role, branchCode);
  if (!key)
    return null;
  const expected = (await sha256(`lofty-s2:${key}:${role}:${branchCode}:${nonce}`)).slice(0, 40);
  if (expected !== sig)
    return null;
  return { role, branchCode };
}
async function insertAuthSessionRow(ctx, token, role, branchCode, device) {
  const now = new Date;
  const db = ctx.db();
  const tokenHash = await sha256(`lofty-session-token:${token}`);
  const existing = await db.select({ id: authSessions.id }).from(authSessions).where(eq(authSessions.tokenHash, tokenHash)).limit(1);
  if (existing.length > 0)
    return;
  await db.insert(authSessions).values({
    tokenHash,
    role,
    branchCode,
    device: device.trim().slice(0, 80),
    createdAt: now,
    lastSeenAt: now,
    lastActiveAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS[role])
  });
}
async function createAuthSession(ctx, role, branchCode, device) {
  const token = await signedSessionToken(ctx, role, branchCode);
  await insertAuthSessionRow(ctx, token, role, branchCode, device);
  return token;
}
async function findAuthSession(ctx, token) {
  if (!token)
    return null;
  const db = ctx.db();
  const tokenHash = await sha256(`lofty-session-token:${token}`);
  const rows = await db.select().from(authSessions).where(eq(authSessions.tokenHash, tokenHash));
  if (rows.some((r) => r.revokedAt))
    return null;
  let row = rows[0];
  if (!row) {
    const verified = await verifySignedSessionToken(ctx, token);
    if (!verified)
      return null;
    await insertAuthSessionRow(ctx, token, verified.role, verified.branchCode, "");
    const restored = await db.select().from(authSessions).where(eq(authSessions.tokenHash, tokenHash)).limit(1);
    row = restored[0];
    if (!row)
      return null;
  }
  const now = new Date;
  if (row.role === "manager") {
    const autoLock = await managerAutoLockMinutes(ctx);
    if (autoLock > 0 && now.getTime() - row.lastActiveAt.getTime() > autoLock * 60000) {
      await db.update(authSessions).set({ revokedAt: now }).where(eq(authSessions.tokenHash, tokenHash));
      await logSecurityEvent(ctx, {
        kind: "session_locked",
        role: "manager",
        title: "Owner / Manager session auto-locked",
        detail: `No use for ${autoLock} minute${autoLock === 1 ? "" : "s"} — login is required again.`
      });
      return null;
    }
  }
  const roleTtl = SESSION_TTL_MS[row.role] ?? SESSION_TTL_MS.branch;
  const renewUntil = row.expiresAt.getTime() < now.getTime() + roleTtl / 2 ? new Date(now.getTime() + roleTtl) : null;
  if (now.getTime() - row.lastSeenAt.getTime() > 60000 || renewUntil) {
    await db.update(authSessions).set({
      lastSeenAt: now,
      ...renewUntil ? { expiresAt: renewUntil } : {}
    }).where(eq(authSessions.id, row.id));
    row.lastSeenAt = now;
    if (renewUntil)
      row.expiresAt = renewUntil;
  }
  return row;
}
async function sessionTokenRevoked(ctx, token) {
  const db = ctx.db();
  const rows = await db.select({ revokedAt: authSessions.revokedAt }).from(authSessions).where(eq(authSessions.tokenHash, await sha256(`lofty-session-token:${token}`)));
  return rows.some((r) => r.revokedAt);
}
async function revokeSessions(ctx, filter) {
  const db = ctx.db();
  const rows = await db.select().from(authSessions);
  const now = new Date;
  let count = 0;
  for (const row of rows) {
    if (row.revokedAt)
      continue;
    if (filter.role && row.role !== filter.role)
      continue;
    if (filter.branchCode !== undefined && row.branchCode !== filter.branchCode)
      continue;
    if (filter.exceptId && row.id === filter.exceptId)
      continue;
    await db.update(authSessions).set({ revokedAt: now }).where(eq(authSessions.id, row.id));
    count += 1;
  }
  return count;
}
async function managerAuthKind(ctx, token) {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "manager")
    return "session";
  if (token && token === await managerSessionToken(ctx)) {
    if (await sessionTokenRevoked(ctx, token))
      return null;
    await insertAuthSessionRow(ctx, token, "manager", "", "");
    return "legacy";
  }
  return null;
}
async function accountsAuthKind(ctx, token) {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "accounts")
    return "session";
  if (token && token === await accountsSessionToken(ctx)) {
    if (await sessionTokenRevoked(ctx, token))
      return null;
    await insertAuthSessionRow(ctx, token, "accounts", "", "");
    return "legacy";
  }
  return null;
}
async function storeAuthKind(ctx, token) {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "store")
    return "session";
  if (token && token === await storeSessionToken(ctx)) {
    if (await sessionTokenRevoked(ctx, token))
      return null;
    await insertAuthSessionRow(ctx, token, "store", "", "");
    return "legacy";
  }
  return null;
}
async function branchAuthKind(ctx, branch, token) {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "branch" && session.branchCode === branch.code)
    return "session";
  if (token && token === await sessionToken(ctx, branch)) {
    if (await sessionTokenRevoked(ctx, token))
      return null;
    await insertAuthSessionRow(ctx, token, "branch", branch.code, "");
    return "legacy";
  }
  return null;
}
var WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "letmein123",
  "welcome123",
  "admin123",
  "lofty123",
  "donut123",
  "bahrain123",
  "abcd1234",
  "11111111",
  "00000000"
]);
function isSequentialText(value) {
  if (value.length < 4)
    return false;
  let up = true;
  let down = true;
  for (let i = 1;i < value.length; i++) {
    const diff = value.charCodeAt(i) - value.charCodeAt(i - 1);
    if (diff !== 1)
      up = false;
    if (diff !== -1)
      down = false;
  }
  return up || down;
}
function requireStrongPassword(password, label) {
  if (password.length < 8) {
    throw new Error(`New ${label} must be at least 8 characters. It was not saved.`);
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error(`New ${label} must have letters and numbers both, e.g. a word with numbers. It was not saved.`);
  }
  const lower = password.toLowerCase();
  if (WEAK_PASSWORDS.has(lower) || lower.includes("lofty") || /^(.)\1+$/.test(password) || isSequentialText(password)) {
    throw new Error(`New ${label} is too easy to guess. Choose a different password. It was not saved.`);
  }
}
function requireStrongCode(code, label) {
  if (/^(.)\1+$/.test(code) || isSequentialText(code) || ["1234", "4321", "0000", "1111", "12345", "54321"].includes(code)) {
    throw new Error(`New ${label} is too easy to guess. Choose a different code. It was not saved.`);
  }
}
function requireStrongPin(pin) {
  if (/^(.)\1+$/.test(pin) || isSequentialText(pin)) {
    throw new Error("New PIN is too easy to guess. Choose a different PIN. It was not saved.");
  }
}
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = value << 8 | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0)
    out += BASE32_ALPHABET[value << 5 - bits & 31];
  return out;
}
function base32Decode(text) {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, "");
  const bytes = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    value = value << 5 | BASE32_ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push(value >>> bits - 8 & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}
async function totpCodeAt(secretBase32, atMs) {
  const counter = Math.floor(atMs / 30000);
  const msg = new Uint8Array(8);
  let rest = counter;
  for (let i = 7;i >= 0; i--) {
    msg[i] = rest & 255;
    rest = Math.floor(rest / 256);
  }
  const keyBytes = base32Decode(secretBase32);
  const key = await crypto.subtle.importKey("raw", keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const offset = (sig[sig.length - 1] ?? 0) & 15;
  const binary = ((sig[offset] ?? 0) & 127) << 24 | ((sig[offset + 1] ?? 0) & 255) << 16 | ((sig[offset + 2] ?? 0) & 255) << 8 | (sig[offset + 3] ?? 0) & 255;
  return String(binary % 1e6).padStart(6, "0");
}
async function verifyTotp(secretBase32, code) {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6 || !secretBase32)
    return false;
  const now = Date.now();
  for (const step of [-30000, 0, 30000]) {
    if (await totpCodeAt(secretBase32, now + step) === clean)
      return true;
  }
  return false;
}
function newTotpSecret() {
  const buf = new Uint8Array(20);
  crypto.getRandomValues(buf);
  return base32Encode(buf);
}
var managerPeriodSchema = _enum(["today", "last7", "last30", "month"]);
var dashboardPeriodSchema = _enum([
  "today",
  "weekly",
  "monthly",
  "yearly",
  "last7",
  "last30",
  "month"
]);
var dayKeySchema = string2().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");
function periodRange(period) {
  const toDay = bahrainDayKey(new Date);
  const fromDay = period === "today" ? toDay : period === "last7" || period === "weekly" ? bahrainDayKey(bahrainDayStart(6)) : period === "last30" ? bahrainDayKey(bahrainDayStart(29)) : period === "yearly" ? `${toDay.slice(0, 4)}-01-01` : `${toDay.slice(0, 7)}-01`;
  return { fromDay, toDay };
}
function requireDayKey(key, label) {
  const [y = 0, m = 0, d = 0] = key.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new Error(`Pick a real ${label} date.`);
  }
  return key;
}
function requireNotFutureDayKey(key, label) {
  const day = requireDayKey(key, label);
  if (day > bahrainDayKey(new Date)) {
    throw new Error(`${label[0]?.toUpperCase() ?? ""}${label.slice(1)} date cannot be in the future. Pick today or an earlier date — nothing was saved.`);
  }
  if (day < "2020-01-01") {
    throw new Error(`${label[0]?.toUpperCase() ?? ""}${label.slice(1)} date is too old. Check the year and pick the real date — nothing was saved.`);
  }
  return day;
}
function sameRecordName(a, b) {
  const norm = (v) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return norm(a) === norm(b);
}
async function requireBranchCode(ctx, code, what) {
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === code);
  if (!branch)
    throw new Error(`Choose a branch for this ${what}.`);
  return branch;
}
function branchNameOf(code, branches) {
  return (branches ?? DEFAULT_BRANCHES).find((b) => b.code === code)?.name ?? code;
}
var managerAuth = {
  token: string2().trim().min(1).max(200)
};
var quantityTextSchema = string2().trim().max(40);
var inventoryLineInputSchema = object({
  stockItemId: number2().int().positive(),
  openingText: quantityTextSchema.optional(),
  receivedText: quantityTextSchema.default(""),
  closingText: quantityTextSchema.default(""),
  requiredText: quantityTextSchema.default("")
});
function qtyMilliLabel(milli) {
  const value = milli / 1000;
  return Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}
var MAX_QUANTITY_MILLI = 1e9;
function checkedQuantityMilli(milli) {
  if (!Number.isFinite(milli) || milli > MAX_QUANTITY_MILLI) {
    throw new Error("Quantity is too big. Write the real quantity, e.g. 10 kg or 2 box.");
  }
  return milli;
}
function pureQuantityMilli(text) {
  const t = text.trim();
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(t))
    return null;
  return checkedQuantityMilli(Math.round(Number(t) * 1000));
}
function leadingQuantityMilli(text) {
  const match = text.trim().match(/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})/);
  if (!match)
    return null;
  return checkedQuantityMilli(Math.round(Number(match[0]) * 1000));
}
function receivedMilliFromText(text) {
  return checkedQuantityMilli(text.split("+").reduce((sum, part) => sum + (leadingQuantityMilli(part) ?? 0), 0));
}
var inventorySheetLineSchema = object({
  stockItemId: number2(),
  itemName: string2(),
  unit: _enum(["pcs", "kg", "litre", "box"]),
  openingMilli: number2(),
  receivedMilli: number2(),
  closingMilli: number2().nullable(),
  requiredMilli: number2(),
  openingText: string2(),
  receivedText: string2(),
  closingText: string2(),
  requiredText: string2(),
  usedMilli: number2().nullable(),
  low: boolean2(),
  sort: number2()
});
var receivedOrderSchema = object({
  id: number2(),
  branchCode: string2(),
  branchName: string2(),
  date: string2(),
  createdAt: string2(),
  items: array(object({
    stockItemId: number2(),
    itemName: string2(),
    unit: _enum(["pcs", "kg", "litre", "box"]),
    receivedMilli: number2(),
    receivedText: string2()
  }))
});
var sentInventorySchema = object({
  id: number2(),
  branchCode: string2(),
  branchName: string2(),
  date: string2(),
  createdAt: string2(),
  status: _enum(["sent", "received"]),
  receivedAt: string2().nullable(),
  items: array(object({
    storeStockItemId: number2(),
    catalogId: number2(),
    itemName: string2(),
    unit: _enum(["pcs", "kg", "litre", "box"]),
    quantityMilli: number2(),
    quantityText: string2()
  }))
});
var inventorySheetSchema = object({
  sheetId: number2(),
  branchCode: string2(),
  branchName: string2(),
  date: string2(),
  status: _enum(["not_started", "draft", "submitted"]),
  submittedBy: string2(),
  submittedAt: string2().nullable(),
  editedAt: string2().nullable(),
  editCount: number2(),
  itemCount: number2(),
  lowCount: number2(),
  lines: array(inventorySheetLineSchema),
  receivedOrders: array(receivedOrderSchema),
  sentInventory: array(sentInventorySchema)
});
var INVENTORY_CATALOG_SEED = [
  { name: "Pistachio Cream", unit: "kg" },
  { name: "Lotus Sauce", unit: "kg" },
  { name: "Break x 12", unit: "pcs" },
  { name: "Almond Milk", unit: "pcs" },
  { name: "Coconut Milk", unit: "pcs" },
  { name: "Karak", unit: "pcs" },
  { name: "Cashewnuts", unit: "kg" },
  { name: "Coff. Beans", unit: "kg" },
  { name: "Van. Powder", unit: "pcs" },
  { name: "Water", unit: "pcs" },
  { name: "Redbull", unit: "pcs" },
  { name: "S.F Redbull", unit: "pcs" },
  { name: "Fresh Milk", unit: "pcs" },
  { name: "F.F. Milk", unit: "pcs" },
  { name: "Low Fat Milk", unit: "pcs" },
  { name: "Skimmed Milk", unit: "pcs" },
  { name: "Rainbow Milk", unit: "pcs" },
  { name: "Lactofil", unit: "pcs" },
  { name: "Dark Sauce", unit: "pcs" },
  { name: "Caramel Sauce", unit: "pcs" },
  { name: "Caramel Syrup", unit: "pcs" },
  { name: "Van. Syrup", unit: "pcs" },
  { name: "Strawberry Syrup", unit: "pcs" },
  { name: "Hazelnut Syrup", unit: "pcs" },
  { name: "Watermelon Syrup", unit: "pcs" },
  { name: "Bluelagoon Syrup", unit: "pcs" },
  { name: "Peach Syrup", unit: "pcs" },
  { name: "Cherry Syrup", unit: "pcs" },
  { name: "Passion Fruit Syrup", unit: "pcs" },
  { name: "Hot Choco Powder", unit: "pcs" },
  { name: "Sugar Tube", unit: "pcs" },
  { name: "Cream Charger", unit: "pcs" },
  { name: "Astro", unit: "pcs" },
  { name: "Fruitloops", unit: "pcs" },
  { name: "Stream", unit: "pcs" },
  { name: "Dark Chips", unit: "kg" },
  { name: "White Chips", unit: "kg" },
  { name: "Milk Chips", unit: "kg" },
  { name: "Lotus Cup & Lid", unit: "pcs" },
  { name: "16oz Cup & Lid", unit: "pcs" },
  { name: "14oz Cup & Lid", unit: "pcs" },
  { name: "Coff. Cup 8oz & Lid", unit: "pcs" },
  { name: "Coff. Cup 12oz & Lid", unit: "pcs" },
  { name: "Fork", unit: "pcs" },
  { name: "Spoon", unit: "pcs" },
  { name: "Pr. Bag Large", unit: "pcs" },
  { name: "Pr. Plate Small", unit: "pcs" },
  { name: "Napkin", unit: "pcs" },
  { name: "Maxi Roll", unit: "pcs" },
  { name: "Gloves Large", unit: "pcs" },
  { name: "Gloves Medium", unit: "pcs" },
  { name: "2 Cup Holder", unit: "pcs" },
  { name: "4 Cup Holder", unit: "pcs" },
  { name: "Cash Roll", unit: "pcs" },
  { name: "Single Box", unit: "pcs" },
  { name: "1/2 Doz Box", unit: "pcs" },
  { name: "1 Doz Box", unit: "pcs" },
  { name: "Straw", unit: "pcs" },
  { name: "Orange", unit: "kg" },
  { name: "Lemon", unit: "kg" },
  { name: "Mint", unit: "pcs" },
  { name: "Garbage Bag", unit: "pcs" },
  { name: "Nutella", unit: "kg" },
  { name: "Credimax", unit: "pcs" },
  { name: "Eid Divider", unit: "pcs" },
  { name: "Mini Divider", unit: "pcs" },
  { name: "Box of 3", unit: "pcs" },
  { name: "Ice Cream Cup", unit: "pcs" },
  { name: "8 oz Lotus Cup", unit: "pcs" },
  { name: "Store Order Paper", unit: "pcs" },
  { name: "Clorex", unit: "pcs" }
];
async function ensureInventoryCatalog(ctx) {
  const db = ctx.db();
  const seeded = await storedSetting(ctx, "inventoryCatalogSeeded");
  let catalog = await db.select().from(inventoryCatalog).orderBy(asc(inventoryCatalog.sort), asc(inventoryCatalog.id));
  if (!seeded && catalog.length === 0) {
    if (INVENTORY_CATALOG_SEED.length > 0)
      await db.insert(inventoryCatalog).values(INVENTORY_CATALOG_SEED.map((item, index) => ({
        name: item.name,
        unit: item.unit,
        sort: index + 1
      })));
    catalog = await db.select().from(inventoryCatalog).orderBy(asc(inventoryCatalog.sort), asc(inventoryCatalog.id));
  }
  if (!seeded)
    await saveSetting(ctx, "inventoryCatalogSeeded", "1");
  if (catalog.length === 0)
    return;
  const branches = await loadBranches(ctx);
  const stockRows = await db.select().from(stockItems);
  const have = new Set(stockRows.filter((r) => r.catalogId > 0).map((r) => `${r.branchCode}:${r.catalogId}`));
  const missingStock = branches.flatMap((branch) => catalog.filter((item) => !have.has(`${branch.code}:${item.id}`)).map((item) => ({
    name: item.name,
    branchCode: branch.code,
    quantityMilli: 0,
    unit: item.unit,
    lowLimitMilli: 0,
    catalogId: item.id,
    sort: item.sort
  })));
  if (missingStock.length > 0)
    await db.insert(stockItems).values(missingStock);
}
async function ensureStoreStock(ctx) {
  await ensureInventoryCatalog(ctx);
  const db = ctx.db();
  const catalog = await db.select().from(inventoryCatalog).orderBy(asc(inventoryCatalog.sort), asc(inventoryCatalog.id));
  const rows = await db.select().from(storeStockItems);
  const byCatalog = new Map(rows.map((r) => [r.catalogId, r]));
  const catalogIds = new Set(catalog.map((c) => c.id));
  for (const row of rows) {
    if (row.catalogId !== 0 && !catalogIds.has(row.catalogId)) {
      await db.delete(storeStockItems).where(eq(storeStockItems.id, row.id));
    }
  }
  for (const item of catalog) {
    const row = byCatalog.get(item.id);
    if (!row) {
      await db.insert(storeStockItems).values({
        catalogId: item.id,
        name: item.name,
        unit: item.unit,
        quantityMilli: 0,
        quantityText: "",
        lowLimitMilli: 0,
        sort: item.sort
      });
    } else if (row.name !== item.name || row.unit !== item.unit || row.sort !== item.sort) {
      await db.update(storeStockItems).set({ name: item.name, unit: item.unit, sort: item.sort }).where(eq(storeStockItems.id, row.id));
    }
  }
  return db.select().from(storeStockItems).orderBy(asc(storeStockItems.sort), asc(storeStockItems.name));
}
var storeStockItemSchema = object({
  id: number2(),
  catalogId: number2(),
  name: string2(),
  unit: _enum(["pcs", "kg", "litre", "box"]),
  quantityMilli: number2(),
  quantityText: string2(),
  lowLimitMilli: number2(),
  low: boolean2(),
  out: boolean2(),
  sort: number2()
});
function storeStockItemOut(row) {
  return {
    id: row.id,
    catalogId: row.catalogId,
    name: row.name,
    unit: row.unit,
    quantityMilli: row.quantityMilli,
    quantityText: row.quantityText.trim() ? row.quantityText : `${qtyMilliLabel(row.quantityMilli)} ${row.unit}`,
    lowLimitMilli: row.lowLimitMilli,
    low: row.quantityMilli > 0 && row.lowLimitMilli > 0 && row.quantityMilli <= row.lowLimitMilli,
    out: row.quantityMilli <= 0,
    sort: row.sort
  };
}
var purchaseRequestSchema = object({
  id: number2(),
  catalogId: number2(),
  itemName: string2(),
  unit: _enum(["pcs", "kg", "litre", "box"]),
  quantityText: string2(),
  quantityMilli: number2(),
  supplierName: string2(),
  status: _enum(["pending", "ordered", "received"]),
  createdAt: string2(),
  receivedAt: string2().nullable()
});
function purchaseRequestOut(row) {
  return {
    id: row.id,
    catalogId: row.catalogId,
    itemName: row.itemName,
    unit: row.unit,
    quantityText: row.quantityText,
    quantityMilli: row.quantityMilli,
    supplierName: row.supplierName,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    receivedAt: row.receivedAt ? row.receivedAt.toISOString() : null
  };
}
async function branchStockItems(ctx, branchCode) {
  const db = ctx.db();
  return db.select().from(stockItems).where(eq(stockItems.branchCode, branchCode)).orderBy(asc(stockItems.sort), asc(stockItems.name));
}
async function findInventorySheet(ctx, branchCode, date) {
  const db = ctx.db();
  const rows = await db.select().from(dailyInventorySheets).where(and(eq(dailyInventorySheets.branchCode, branchCode), eq(dailyInventorySheets.invDate, date))).limit(1);
  return rows[0] ?? null;
}
async function inventorySheetLines(ctx, sheetId) {
  const db = ctx.db();
  return db.select().from(dailyInventoryLines).where(eq(dailyInventoryLines.sheetId, sheetId)).orderBy(asc(dailyInventoryLines.id));
}
async function openingMapForItems(ctx, branchCode, date, items2) {
  const db = ctx.db();
  const out = new Map;
  const prior = await db.select({ id: dailyInventorySheets.id }).from(dailyInventorySheets).where(and(eq(dailyInventorySheets.branchCode, branchCode), eq(dailyInventorySheets.status, "submitted"), lt(dailyInventorySheets.invDate, date))).orderBy(desc(dailyInventorySheets.invDate));
  if (prior.length > 0) {
    const lines = await db.select().from(dailyInventoryLines).where(inArray(dailyInventoryLines.sheetId, prior.map((sheet) => sheet.id)));
    const linesBySheet = new Map;
    for (const line of lines) {
      const list = linesBySheet.get(line.sheetId) ?? [];
      list.push(line);
      linesBySheet.set(line.sheetId, list);
    }
    for (const sheet of prior) {
      for (const line of linesBySheet.get(sheet.id) ?? []) {
        if (out.has(line.stockItemId))
          continue;
        if (line.closingText.trim() || line.closingMilli !== null) {
          const milli = line.closingMilli ?? 0;
          out.set(line.stockItemId, {
            milli,
            text: line.closingText.trim() ? line.closingText : qtyMilliLabel(milli)
          });
        }
      }
    }
  }
  for (const item of items2) {
    if (!out.has(item.id)) {
      out.set(item.id, {
        milli: item.quantityMilli,
        text: qtyMilliLabel(item.quantityMilli)
      });
    }
  }
  return out;
}
async function openingForItem(ctx, branchCode, date, item) {
  const map = await openingMapForItems(ctx, branchCode, date, [item]);
  return map.get(item.id) ?? {
    milli: item.quantityMilli,
    text: qtyMilliLabel(item.quantityMilli)
  };
}
async function listReceivedOrders(ctx, date, branchCode = "") {
  const db = ctx.db();
  const rows = await db.select().from(inventoryReceipts).where(branchCode ? and(eq(inventoryReceipts.receiptDate, date), eq(inventoryReceipts.branchCode, branchCode)) : eq(inventoryReceipts.receiptDate, date)).orderBy(desc(inventoryReceipts.id));
  const branches = await loadBranches(ctx);
  const nameByCode = new Map(branches.map((b) => [b.code, b.name]));
  return rows.map((row) => {
    let items2 = [];
    try {
      const parsed = JSON.parse(row.items);
      if (Array.isArray(parsed)) {
        items2 = parsed.filter((i) => !!i && typeof i === "object" && typeof i.itemName === "string").map((i) => {
          const receivedMilli = typeof i.receivedMilli === "number" ? i.receivedMilli : 0;
          const unit = i.unit === "kg" || i.unit === "litre" || i.unit === "box" ? i.unit : "pcs";
          return {
            stockItemId: typeof i.stockItemId === "number" ? i.stockItemId : 0,
            itemName: String(i.itemName),
            unit,
            receivedMilli,
            receivedText: typeof i.receivedText === "string" && i.receivedText.trim() ? i.receivedText : qtyMilliLabel(receivedMilli)
          };
        });
      }
    } catch {
      items2 = [];
    }
    return {
      id: row.id,
      branchCode: row.branchCode,
      branchName: nameByCode.get(row.branchCode) ?? row.branchCode,
      date: row.receiptDate,
      createdAt: row.createdAt.toISOString(),
      items: items2
    };
  });
}
async function listSentInventory(ctx, opts) {
  const db = ctx.db();
  const conditions = [
    ...opts.date ? [eq(sentInventory.sendDate, opts.date)] : [],
    ...opts.branchCode ? [eq(sentInventory.branchCode, opts.branchCode)] : [],
    ...opts.status ? [eq(sentInventory.status, opts.status)] : []
  ];
  const rows = await db.select().from(sentInventory).where(conditions.length > 0 ? and(...conditions) : undefined).orderBy(desc(sentInventory.id));
  const branches = await loadBranches(ctx);
  const nameByCode = new Map(branches.map((b) => [b.code, b.name]));
  return rows.map((row) => {
    let items2 = [];
    try {
      const parsed = JSON.parse(row.items);
      if (Array.isArray(parsed)) {
        items2 = parsed.filter((i) => !!i && typeof i === "object" && typeof i.itemName === "string").map((i) => {
          const quantityMilli = typeof i.quantityMilli === "number" ? i.quantityMilli : 0;
          const unit = i.unit === "kg" || i.unit === "litre" || i.unit === "box" ? i.unit : "pcs";
          return {
            storeStockItemId: typeof i.storeStockItemId === "number" ? i.storeStockItemId : 0,
            catalogId: typeof i.catalogId === "number" ? i.catalogId : 0,
            itemName: String(i.itemName),
            unit,
            quantityMilli,
            quantityText: typeof i.quantityText === "string" && i.quantityText.trim() ? i.quantityText : qtyMilliLabel(quantityMilli)
          };
        });
      }
    } catch {
      items2 = [];
    }
    return {
      id: row.id,
      branchCode: row.branchCode,
      branchName: nameByCode.get(row.branchCode) ?? row.branchCode,
      date: row.sendDate,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      receivedAt: row.receivedAt ? row.receivedAt.toISOString() : null,
      items: items2
    };
  });
}
function savedLineTexts(saved) {
  return {
    openingText: saved.openingText.trim() ? saved.openingText : qtyMilliLabel(saved.openingMilli),
    receivedText: saved.receivedText.trim() ? saved.receivedText : saved.receivedMilli > 0 ? qtyMilliLabel(saved.receivedMilli) : "",
    closingText: saved.closingText.trim() ? saved.closingText : saved.closingMilli === null ? "" : qtyMilliLabel(saved.closingMilli),
    requiredText: saved.requiredText.trim() ? saved.requiredText : saved.requiredMilli > 0 ? qtyMilliLabel(saved.requiredMilli) : ""
  };
}
function usedFromTexts(openingText, receivedText, closingText) {
  const opening = pureQuantityMilli(openingText);
  const received = receivedText.trim() ? pureQuantityMilli(receivedText) : 0;
  const closing = pureQuantityMilli(closingText);
  if (opening === null || received === null || closing === null)
    return null;
  return opening + received - closing;
}
async function buildInventorySheet(ctx, branch, date, catalogReady = false) {
  if (!catalogReady)
    await ensureInventoryCatalog(ctx);
  const items2 = await branchStockItems(ctx, branch.code);
  const sheet = await findInventorySheet(ctx, branch.code, date);
  const savedLines = sheet ? await inventorySheetLines(ctx, sheet.id) : [];
  const savedByItem = new Map(savedLines.map((l) => [l.stockItemId, l]));
  const openings = items2.some((item) => !savedByItem.has(item.id)) ? await openingMapForItems(ctx, branch.code, date, items2) : new Map;
  const lines = [];
  for (const item of items2) {
    const saved = savedByItem.get(item.id);
    const opening = saved ? { milli: saved.openingMilli, text: savedLineTexts(saved).openingText } : openings.get(item.id) ?? {
      milli: item.quantityMilli,
      text: qtyMilliLabel(item.quantityMilli)
    };
    const texts = saved ? savedLineTexts(saved) : {
      openingText: opening.text,
      receivedText: "",
      closingText: "",
      requiredText: ""
    };
    const closingMilli = saved?.closingMilli ?? null;
    lines.push({
      stockItemId: item.id,
      itemName: item.name,
      unit: item.unit,
      openingMilli: opening.milli,
      receivedMilli: saved?.receivedMilli ?? 0,
      closingMilli,
      requiredMilli: saved?.requiredMilli ?? 0,
      ...texts,
      usedMilli: usedFromTexts(texts.openingText, texts.receivedText, texts.closingText),
      low: item.lowLimitMilli > 0 && (texts.closingText.trim() ? closingMilli ?? 0 : item.quantityMilli) <= item.lowLimitMilli,
      sort: item.sort
    });
    savedByItem.delete(item.id);
  }
  for (const saved of savedByItem.values()) {
    const texts = savedLineTexts(saved);
    lines.push({
      stockItemId: saved.stockItemId,
      itemName: saved.itemName,
      unit: saved.unit,
      openingMilli: saved.openingMilli,
      receivedMilli: saved.receivedMilli,
      closingMilli: saved.closingMilli,
      requiredMilli: saved.requiredMilli,
      ...texts,
      usedMilli: usedFromTexts(texts.openingText, texts.receivedText, texts.closingText),
      low: false,
      sort: 999
    });
  }
  return {
    sheetId: sheet?.id ?? 0,
    branchCode: branch.code,
    branchName: branch.name,
    date,
    status: sheet ? sheet.status : "not_started",
    submittedBy: sheet?.submittedBy ?? "",
    submittedAt: sheet?.submittedAt ? sheet.submittedAt.toISOString() : null,
    editedAt: sheet?.editedAt ? sheet.editedAt.toISOString() : null,
    editCount: sheet?.editCount ?? 0,
    itemCount: items2.length,
    lowCount: lines.filter((l) => l.low).length,
    lines,
    receivedOrders: await listReceivedOrders(ctx, date, branch.code),
    sentInventory: await listSentInventory(ctx, {
      branchCode: branch.code,
      status: "sent"
    })
  };
}
async function saveReceivedConfirm(ctx, branch, entries, at = new Date) {
  const today = bahrainDayKey(at);
  const db = ctx.db();
  const receiptItems = entries.map(({ item, receivedText, receivedMilli }) => ({
    stockItemId: item.id,
    itemName: item.name,
    unit: item.unit,
    receivedMilli,
    receivedText
  }));
  await db.insert(inventoryReceipts).values({
    branchCode: branch.code,
    receiptDate: today,
    items: JSON.stringify(receiptItems),
    createdAt: at
  });
  for (const { item, receivedMilli } of entries) {
    await db.update(stockItems).set({
      quantityMilli: sql`quantity_milli + ${receivedMilli}`,
      updatedAt: new Date
    }).where(eq(stockItems.id, item.id));
  }
  let sheet = await findInventorySheet(ctx, branch.code, today);
  if (!sheet) {
    const inserted = await db.insert(dailyInventorySheets).values({ branchCode: branch.code, invDate: today, status: "draft" }).returning();
    sheet = inserted[0] ?? null;
  }
  if (sheet && sheet.status !== "submitted") {
    const lines = await inventorySheetLines(ctx, sheet.id);
    const lineByItem = new Map(lines.map((l) => [l.stockItemId, l]));
    for (const { item, receivedText } of entries) {
      const line = lineByItem.get(item.id);
      if (line) {
        const written = savedLineTexts(line).receivedText.trim();
        const combined = written ? `${written} + ${receivedText}` : receivedText;
        await db.update(dailyInventoryLines).set({
          receivedText: combined,
          receivedMilli: receivedMilliFromText(combined)
        }).where(eq(dailyInventoryLines.id, line.id));
      } else {
        const opening = await openingForItem(ctx, branch.code, today, item);
        await db.insert(dailyInventoryLines).values({
          sheetId: sheet.id,
          stockItemId: item.id,
          itemName: item.name,
          unit: item.unit,
          openingMilli: opening.milli,
          openingText: opening.text,
          receivedMilli: receivedMilliFromText(receivedText),
          receivedText,
          closingMilli: null
        });
      }
    }
    await db.update(dailyInventorySheets).set({ updatedAt: new Date }).where(eq(dailyInventorySheets.id, sheet.id));
  }
}
async function saveInventorySheet(ctx, branch, date, inputs, mode, submittedBy, managerEdit = false, replay = false, branchEdit = false) {
  const db = ctx.db();
  await ensureInventoryCatalog(ctx);
  const items2 = await branchStockItems(ctx, branch.code);
  if (items2.length === 0) {
    throw new Error("No stock items for this branch yet. Ask the manager to add items in Stock first.");
  }
  const existing = await findInventorySheet(ctx, branch.code, date);
  const editingSubmitted = existing?.status === "submitted" && branchEdit && !managerEdit;
  if (existing?.status === "submitted" && !managerEdit && !branchEdit) {
    if (replay)
      return buildInventorySheet(ctx, branch, date, true);
    throw new Error("Today's Daily Inventory is already sent. Press Edit on the sent form to change it.");
  }
  if (editingSubmitted && mode !== "submit") {
    throw new Error("Press Save Edit to save the edited inventory form.");
  }
  if (editingSubmitted && existing) {
    const savedBefore = await inventorySheetLines(ctx, existing.id);
    const savedById = new Map(savedBefore.map((l) => [l.stockItemId, l]));
    const changed = inputs.some((input) => {
      const saved = savedById.get(input.stockItemId);
      if (!saved)
        return true;
      const texts = savedLineTexts(saved);
      return input.receivedText.trim() !== texts.receivedText.trim() || input.closingText.trim() !== texts.closingText.trim() || input.requiredText.trim() !== texts.requiredText.trim();
    });
    if (!changed)
      return buildInventorySheet(ctx, branch, date, true);
  }
  const byItem = new Map(inputs.map((l) => [l.stockItemId, l]));
  for (const item of items2) {
    const input = byItem.get(item.id);
    if (!input) {
      throw new Error(`Count every item first — ${item.name} is missing from the sheet.`);
    }
    if (mode === "submit" && !input.closingText.trim()) {
      throw new Error(`Write the REMAINING stock for ${item.name} before submitting (0 if finished).`);
    }
  }
  let sheet = existing;
  if (!sheet) {
    const inserted = await db.insert(dailyInventorySheets).values({ branchCode: branch.code, invDate: date, status: "draft" }).returning();
    sheet = inserted[0] ?? null;
    if (!sheet)
      throw new Error("Daily Inventory could not be saved. Try again.");
  }
  const savedLines = await inventorySheetLines(ctx, sheet.id);
  const savedByItem = new Map(savedLines.map((l) => [l.stockItemId, l]));
  const openings = items2.some((item) => !savedByItem.has(item.id)) ? await openingMapForItems(ctx, branch.code, date, items2) : new Map;
  for (const item of items2) {
    const input = byItem.get(item.id);
    if (!input)
      continue;
    const saved = savedByItem.get(item.id);
    const opening = managerEdit && input.openingText !== undefined ? {
      text: input.openingText.trim() || "0",
      milli: leadingQuantityMilli(input.openingText) ?? 0
    } : saved ? {
      milli: saved.openingMilli,
      text: savedLineTexts(saved).openingText
    } : openings.get(item.id) ?? {
      milli: item.quantityMilli,
      text: qtyMilliLabel(item.quantityMilli)
    };
    const receivedText = input.receivedText.trim();
    const closingText = input.closingText.trim();
    const requiredText = input.requiredText.trim();
    const closingLeading = closingText ? leadingQuantityMilli(closingText) : null;
    const values = {
      sheetId: sheet.id,
      stockItemId: item.id,
      itemName: item.name,
      unit: item.unit,
      openingMilli: opening.milli,
      openingText: opening.text,
      receivedMilli: receivedMilliFromText(receivedText),
      receivedText,
      closingMilli: closingText ? closingLeading ?? 0 : null,
      closingText,
      requiredMilli: leadingQuantityMilli(requiredText) ?? 0,
      requiredText
    };
    if (saved) {
      await db.update(dailyInventoryLines).set(values).where(eq(dailyInventoryLines.id, saved.id));
    } else {
      await db.insert(dailyInventoryLines).values(values);
    }
    if (mode === "submit" && closingLeading !== null) {
      await db.update(stockItems).set({ quantityMilli: closingLeading, updatedAt: new Date }).where(eq(stockItems.id, item.id));
    }
  }
  await db.update(dailyInventorySheets).set(editingSubmitted && existing ? {
    status: "submitted",
    submittedBy: existing.submittedBy || submittedBy,
    submittedAt: existing.submittedAt ?? new Date,
    editedAt: new Date,
    editCount: existing.editCount + 1,
    updatedAt: new Date
  } : {
    status: mode === "submit" ? "submitted" : "draft",
    submittedBy: mode === "submit" ? submittedBy : "",
    submittedAt: mode === "submit" ? new Date : null,
    editedAt: null,
    editCount: 0,
    updatedAt: new Date
  }).where(eq(dailyInventorySheets.id, sheet.id));
  ctx.invalidateQueries();
  return buildInventorySheet(ctx, branch, date);
}
var APPROVAL_REASON_OPTIONS = [
  "Guest Care",
  "Guest Request",
  "Manager Decision",
  "IR"
];
var isApprovalReasonOption = (value) => APPROVAL_REASON_OPTIONS.includes(value);
var reasonOptionField = string2().trim().max(30).default("");
var BRANCH_OFFLINE_AFTER_MS = 60000;
function presenceStatus(row, now) {
  if (!row)
    return { status: "unknown", offlineSince: null };
  if (row.state === "logout")
    return { status: "logout", offlineSince: null };
  const silentMs = now.getTime() - row.lastSeenAt.getTime();
  if (silentMs > BRANCH_OFFLINE_AFTER_MS) {
    return {
      status: "offline",
      offlineSince: new Date(row.lastSeenAt.getTime() + BRANCH_OFFLINE_AFTER_MS)
    };
  }
  return { status: "online", offlineSince: null };
}
async function ensureBranchPresence(ctx, branches) {
  const db = ctx.db();
  const rows = await db.select().from(branchPresence);
  const have = new Set(rows.map((r) => r.branchCode));
  const missing = branches.filter((b) => !have.has(b.code));
  for (const branch of missing) {
    const values = {
      branchCode: branch.code,
      state: "logout",
      lastSeenAt: new Date(0),
      lastOfflineAt: null,
      lastOnlineAt: null,
      updatedAt: new Date(0)
    };
    await db.insert(branchPresence).values(values).onConflictDoNothing();
    rows.push(values);
  }
  return rows;
}
var APPROVAL_KIND_LABELS = {
  void: "Void Bill",
  cancel: "Running Order Cancel",
  cashout: "Cash Out"
};
async function storedApprovalCodeHash(ctx, kind) {
  const db = ctx.db();
  const rows = await db.select().from(settings).where(eq(settings.key, `managerCode:${kind}`)).limit(1);
  return rows[0]?.value ?? null;
}
async function checkApprovalCode(ctx, kind, code) {
  if (!code)
    return false;
  const stored = await storedApprovalCodeHash(ctx, kind);
  if (stored) {
    const given = await sha256(`lofty-pos:manager-code:${kind}:${code}`);
    return given === stored;
  }
  return await checkManagerCode(ctx, code) || await checkManagerPassword(ctx, code);
}
var APPROVAL_MAX_FAILURES = 5;
var APPROVAL_LOCK_MINUTES = 15;
function approvalAttemptKey(kind, branchCode) {
  return `approval:${kind}:${branchCode}`;
}
async function approvalLockRemainingMs(ctx, kind, branchCode) {
  return loginLockRemainingMs(ctx, approvalAttemptKey(kind, branchCode));
}
function approvalLockedMessage(label, remainingMs) {
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `Too many wrong ${label} code attempts. The code is locked for security — try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
async function requireApprovalNotLocked(ctx, kind, branchCode, label) {
  const remaining = await approvalLockRemainingMs(ctx, kind, branchCode);
  if (remaining > 0)
    throw new Error(approvalLockedMessage(label, remaining));
}
async function recordApprovalFailure(ctx, args) {
  const key = approvalAttemptKey(args.kind, args.branchCode);
  const db = ctx.db();
  const rows = await db.select().from(loginAttempts).where(eq(loginAttempts.attemptKey, key)).limit(1);
  const now = new Date;
  const failures = (rows[0]?.failures ?? 0) + 1;
  const locksNow = failures >= APPROVAL_MAX_FAILURES;
  const lockedUntil = locksNow ? new Date(now.getTime() + APPROVAL_LOCK_MINUTES * 60000) : rows[0]?.lockedUntil ?? null;
  const values = {
    attemptKey: key,
    failures: locksNow ? 0 : failures,
    lockedUntil,
    lastFailedAt: now,
    updatedAt: now
  };
  await db.insert(loginAttempts).values(values).onConflictDoUpdate({ target: loginAttempts.attemptKey, set: values });
  await logSecurityEvent(ctx, {
    kind: "approval_code_failed",
    role: "branch",
    branchCode: args.branchCode,
    title: `Wrong ${args.label} code — Lofty ${args.branchName} Branch`,
    detail: locksNow ? `${APPROVAL_MAX_FAILURES} wrong attempts — ${args.label} code locked for ${APPROVAL_LOCK_MINUTES} minutes.` : `Wrong code attempt ${failures} of ${APPROVAL_MAX_FAILURES}.`
  });
  return {
    lockMs: locksNow ? APPROVAL_LOCK_MINUTES * 60000 : 0,
    triesLeft: Math.max(0, APPROVAL_MAX_FAILURES - failures)
  };
}
async function clearApprovalFailures(ctx, kind, branchCode) {
  const db = ctx.db();
  await db.delete(loginAttempts).where(eq(loginAttempts.attemptKey, approvalAttemptKey(kind, branchCode)));
}
async function checkApprovalCodeLimited(ctx, kind, branch, code, notDone) {
  if (!code)
    return false;
  await requireApprovalNotLocked(ctx, kind, branch.code, APPROVAL_KIND_LABELS[kind]);
  const ok = await checkApprovalCode(ctx, kind, code) || await checkManagerPassword(ctx, code);
  if (ok) {
    await clearApprovalFailures(ctx, kind, branch.code);
    return true;
  }
  const { lockMs, triesLeft } = await recordApprovalFailure(ctx, {
    kind,
    branchCode: branch.code,
    branchName: branch.name,
    label: APPROVAL_KIND_LABELS[kind]
  });
  if (lockMs > 0)
    throw new Error(approvalLockedMessage(APPROVAL_KIND_LABELS[kind], lockMs));
  throw new Error(`${APPROVAL_KIND_LABELS[kind]} code is wrong. ${notDone} ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left before the code locks for ${APPROVAL_LOCK_MINUTES} minutes.`);
}
var VOID_APPROVAL_TTL_MS = 15 * 60 * 1000;
async function loadVoidApproval(ctx, id) {
  const db = ctx.db();
  const rows = await db.select().from(voidApprovals).where(eq(voidApprovals.id, id)).limit(1);
  const row = rows[0] ?? null;
  if (row && row.kind !== "cashout" && (row.status === "pending" || row.status === "approved") && Date.now() - row.createdAt.getTime() > VOID_APPROVAL_TTL_MS) {
    await db.update(voidApprovals).set({ status: "expired", dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, id));
    return { ...row, status: "expired", dotCount: 0 };
  }
  return row;
}
var DENOMINATIONS_FILS = [
  20000,
  1e4,
  5000,
  1000,
  500,
  100,
  50,
  25,
  10,
  5
];
var denominationSchema = object({
  denomFils: number2().int().positive(),
  qty: number2().int().min(0).max(9999)
});
function cleanDenominations(rows) {
  const byDenom = new Map;
  for (const row of rows) {
    if (!DENOMINATIONS_FILS.includes(row.denomFils)) {
      throw new Error("That cash denomination is not a Bahrain note or coin.");
    }
    byDenom.set(row.denomFils, (byDenom.get(row.denomFils) ?? 0) + row.qty);
  }
  return DENOMINATIONS_FILS.filter((d) => (byDenom.get(d) ?? 0) > 0).map((d) => ({ denomFils: d, qty: byDenom.get(d) ?? 0 }));
}
function denominationsTotalFils(rows) {
  return rows.reduce((sum, r) => sum + r.denomFils * r.qty, 0);
}
function parseDenominations(raw) {
  if (!raw)
    return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed))
      return [];
    return parsed.filter((r) => typeof r === "object" && r !== null && typeof r.denomFils === "number" && typeof r.qty === "number");
  } catch {
    return [];
  }
}
var SUMMARY_PAYMENTS = [
  "Card",
  "Cash",
  "Jahez",
  "Keeta",
  "Talabat",
  "BenefitPay",
  "Apple Pay",
  "On Account",
  "Other"
];
var summaryBillLineSchema = object({
  billNo: number2(),
  orderType: string2(),
  payment: string2(),
  splits: array(paymentSplitSchema).default([]),
  totalFils: number2(),
  createdAt: string2(),
  closedAt: string2().nullable(),
  voidReason: string2().default(""),
  lines: array(billLineSchema)
});
var cashSummarySchema = object({
  id: number2(),
  branch: branchSchema,
  workerName: string2(),
  generatedAt: string2(),
  shiftFrom: string2().nullable().default(null),
  payments: array(object({
    payment: string2(),
    count: number2(),
    totalFils: number2()
  })),
  paymentBills: array(object({
    payment: string2(),
    bills: array(object({
      billNo: number2(),
      amountFils: number2(),
      createdAt: string2()
    }))
  })).default([]),
  totalSalesFils: number2(),
  totalBills: number2(),
  vatFils: number2(),
  discountFils: number2(),
  discounts: array(object({
    pct: number2(),
    count: number2(),
    totalFils: number2()
  })).default([]),
  cashSalesFils: number2(),
  cashInFils: number2(),
  cashOutEntryFils: number2(),
  expectedCashFils: number2(),
  countedFils: number2(),
  differenceFils: number2(),
  managerReason: string2().default(""),
  reasonOption: string2().default(""),
  denominations: array(denominationSchema),
  cashInEntries: array(object({
    id: number2().default(0),
    amountFils: number2(),
    reason: string2(),
    createdAt: string2(),
    denominations: array(denominationSchema)
  })),
  cashOutEntries: array(object({
    amountFils: number2(),
    reason: string2(),
    createdAt: string2()
  })),
  openOrdersCount: number2(),
  openOrdersTotalFils: number2(),
  voidBills: array(summaryBillLineSchema),
  voidTotalFils: number2(),
  cancelledOrders: array(summaryBillLineSchema),
  cancelledTotalFils: number2()
});
function withDemoSummaryPhone(summary) {
  return { ...summary, branch: withDemoBranchPhone(summary.branch) };
}
var managerCashSummarySchema = cashSummarySchema.extend({
  managerReason: string2().default("")
});
var topSaleCycleSchema = object({
  salesFils: number2(),
  bills: number2(),
  vatFils: number2(),
  payments: array(object({
    payment: string2(),
    count: number2(),
    totalFils: number2()
  })),
  cashOutDone: number2(),
  cashOutTotal: number2(),
  pendingBranchNames: array(string2()),
  startedAt: string2(),
  lastResetAt: string2().nullable()
});
async function loadTopSaleCycle(ctx, branches, billRows) {
  const db = ctx.db();
  const summaryRows = await db.select().from(cashSummaries).orderBy(asc(cashSummaries.id));
  const cashOutTimes = new Map;
  for (const row of summaryRows) {
    const list = cashOutTimes.get(row.branchCode) ?? [];
    list.push(row.createdAt.getTime());
    cashOutTimes.set(row.branchCode, list);
  }
  const active = branches.filter((b) => b.active);
  const iso = (ms) => new Date(ms).toISOString();
  const parseMs = (value) => typeof value === "string" ? new Date(value).getTime() : NaN;
  let startedAtMs = 0;
  let lastResetAt = null;
  const branchState = new Map;
  const raw = await storedSetting(ctx, "topSaleCycle");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      startedAtMs = parseMs(parsed.startedAt);
      if (typeof parsed.lastResetAt === "string") {
        lastResetAt = parsed.lastResetAt;
      }
      if (parsed.branches && typeof parsed.branches === "object" && !Array.isArray(parsed.branches)) {
        for (const [code, value] of Object.entries(parsed.branches)) {
          if (!value || typeof value !== "object")
            continue;
          const entry = value;
          const startMs = parseMs(entry.startAt);
          if (Number.isNaN(startMs))
            continue;
          const doneMs = parseMs(entry.doneAt);
          branchState.set(code, {
            startAt: iso(startMs),
            doneAt: Number.isNaN(doneMs) ? null : iso(doneMs),
            nextBoundaries: Array.isArray(entry.nextBoundaries) ? entry.nextBoundaries.map(parseMs).filter((ms) => !Number.isNaN(ms)).sort((a, b) => a - b).map(iso) : []
          });
        }
      }
    } catch {}
  }
  if (!startedAtMs || Number.isNaN(startedAtMs)) {
    startedAtMs = bahrainDayStart(0).getTime();
    lastResetAt = null;
    branchState.clear();
  }
  for (const branch of branches) {
    if (!branchState.has(branch.code)) {
      branchState.set(branch.code, {
        startAt: iso(startedAtMs),
        doneAt: null,
        nextBoundaries: []
      });
    }
  }
  for (const branch of branches) {
    const entry = branchState.get(branch.code);
    if (!entry)
      continue;
    const recorded = new Set([entry.doneAt, ...entry.nextBoundaries].filter((v) => v !== null).map((v) => new Date(v).getTime()));
    const startMs = new Date(entry.startAt).getTime();
    for (const ms of cashOutTimes.get(branch.code) ?? []) {
      if (ms <= startMs || recorded.has(ms))
        continue;
      if (entry.doneAt === null) {
        entry.doneAt = iso(ms);
      } else {
        entry.nextBoundaries.push(iso(ms));
      }
      recorded.add(ms);
    }
    entry.nextBoundaries.sort();
  }
  let reset = false;
  while (active.length > 0 && active.every((b) => branchState.get(b.code)?.doneAt !== null)) {
    const resetMs = Math.max(...active.map((b) => new Date(branchState.get(b.code)?.doneAt ?? 0).getTime()));
    for (const branch of branches) {
      const entry = branchState.get(branch.code);
      if (!entry)
        continue;
      entry.startAt = entry.doneAt ?? iso(resetMs);
      entry.doneAt = entry.nextBoundaries.shift() ?? null;
    }
    startedAtMs = resetMs;
    lastResetAt = iso(resetMs);
    reset = true;
  }
  const stateJson = JSON.stringify({
    startedAt: iso(startedAtMs),
    lastResetAt,
    branches: Object.fromEntries(branchState)
  });
  if (stateJson !== raw) {
    await saveSetting(ctx, "topSaleCycle", stateJson);
  }
  const doneCodes = new Set(active.filter((b) => branchState.get(b.code)?.doneAt !== null).map((b) => b.code));
  const cycleBills = billRows.filter((r) => {
    if (r.status !== "paid")
      return false;
    const entry = branchState.get(r.branchCode);
    if (!entry)
      return false;
    const ms = (r.closedAt ?? r.createdAt).getTime();
    if (ms <= new Date(entry.startAt).getTime())
      return false;
    if (entry.doneAt !== null && ms > new Date(entry.doneAt).getTime()) {
      return false;
    }
    return true;
  });
  const payMap = new Map;
  for (const name of SUMMARY_PAYMENTS) {
    payMap.set(name, { count: 0, totalFils: 0 });
  }
  for (const r of cycleBills) {
    for (const part of billSplits(r)) {
      const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += part.amountFils;
      payMap.set(part.payment, cur);
    }
  }
  return {
    cycle: {
      salesFils: cycleBills.reduce((s, r) => s + r.totalFils, 0),
      bills: cycleBills.length,
      vatFils: cycleBills.reduce((s, r) => s + r.vatFils, 0),
      payments: [...payMap.entries()].filter(([, v]) => v.count > 0).map(([payment, v]) => ({
        payment,
        count: v.count,
        totalFils: v.totalFils
      })),
      cashOutDone: doneCodes.size,
      cashOutTotal: active.length,
      pendingBranchNames: active.filter((b) => !doneCodes.has(b.code)).map((b) => b.name),
      startedAt: iso(startedAtMs),
      lastResetAt
    },
    doneCodes,
    reset
  };
}
async function buildCashSummary(ctx, branch, counted, workerName, untilMs = 0) {
  const db = ctx.db();
  const lastOutRows = await db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1);
  const shiftStartMs = lastOutRows[0] ? lastOutRows[0].createdAt.getTime() : 0;
  const billRows = await db.select().from(bills).where(eq(bills.branchCode, branch.code)).orderBy(asc(bills.id));
  const allLines = await db.select().from(billLines);
  const linesByBill = new Map;
  for (const line of allLines) {
    const list = linesByBill.get(line.billId) ?? [];
    list.push(line);
    linesByBill.set(line.billId, list);
  }
  const effectiveAt = (r) => r.closedAt ?? r.createdAt;
  const todayRows = billRows.filter((r) => effectiveAt(r).getTime() > shiftStartMs && (!untilMs || effectiveAt(r).getTime() <= untilMs));
  const paid = todayRows.filter((r) => r.status === "paid");
  const voided = todayRows.filter((r) => r.status === "void");
  const cancelled = todayRows.filter((r) => r.status === "cancelled");
  const open = billRows.filter((r) => r.status === "open" && (!untilMs || r.createdAt.getTime() <= untilMs));
  const payMap = new Map;
  for (const name of SUMMARY_PAYMENTS) {
    payMap.set(name, { count: 0, totalFils: 0 });
  }
  for (const r of paid) {
    for (const part of billSplits(r)) {
      const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += part.amountFils;
      payMap.set(part.payment, cur);
    }
  }
  const movements = await db.select().from(cashMovements).where(eq(cashMovements.branchCode, branch.code)).orderBy(asc(cashMovements.id));
  const todayMovements = movements.filter((m) => m.createdAt.getTime() > shiftStartMs && (!untilMs || m.createdAt.getTime() <= untilMs));
  const cashInEntries = todayMovements.filter((m) => m.kind === "in").map((m) => ({
    id: m.id,
    amountFils: m.amountFils,
    reason: m.reason,
    createdAt: m.createdAt.toISOString(),
    denominations: parseDenominations(m.denominations)
  }));
  const cashOutEntries = todayMovements.filter((m) => m.kind === "out").map((m) => ({
    amountFils: m.amountFils,
    reason: m.reason,
    createdAt: m.createdAt.toISOString()
  }));
  const cashSalesFils = payMap.get("Cash")?.totalFils ?? 0;
  const cashInFils = cashInEntries.reduce((s, e) => s + e.amountFils, 0);
  const cashOutEntryFils = cashOutEntries.reduce((s, e) => s + e.amountFils, 0);
  const expectedCashFils = cashInFils + cashSalesFils - cashOutEntryFils;
  const countedFils = denominationsTotalFils(counted);
  const discountMap = new Map;
  for (const r of paid) {
    if (r.discountPct > 0 && r.discountFils > 0) {
      const cur = discountMap.get(r.discountPct) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += r.discountFils;
      discountMap.set(r.discountPct, cur);
    }
  }
  const toSummaryBill = (r) => ({
    billNo: r.billNo,
    orderType: r.orderType,
    payment: r.payment,
    splits: billSplits(r),
    totalFils: r.totalFils,
    createdAt: r.createdAt.toISOString(),
    closedAt: r.closedAt ? r.closedAt.toISOString() : null,
    voidReason: r.voidReason,
    lines: (linesByBill.get(r.id) ?? []).map((l) => ({
      name: l.name,
      priceFils: l.priceFils,
      qty: l.qty
    }))
  });
  return {
    id: 0,
    branch: { ...branch },
    workerName,
    generatedAt: new Date().toISOString(),
    shiftFrom: cashInEntries[0]?.createdAt ?? null,
    payments: [...payMap.entries()].filter(([, v]) => v.count > 0).map(([payment, v]) => ({
      payment,
      count: v.count,
      totalFils: v.totalFils
    })),
    paymentBills: (() => {
      const byPayment = new Map;
      for (const r of paid) {
        for (const part of billSplits(r)) {
          const list = byPayment.get(part.payment) ?? [];
          list.push({
            billNo: r.billNo,
            amountFils: part.amountFils,
            createdAt: effectiveAt(r).toISOString()
          });
          byPayment.set(part.payment, list);
        }
      }
      return [...byPayment.entries()].map(([payment, bills2]) => ({
        payment,
        bills: bills2
      }));
    })(),
    totalSalesFils: paid.reduce((s, r) => s + r.totalFils, 0),
    totalBills: paid.length,
    vatFils: paid.reduce((s, r) => s + r.vatFils, 0),
    discountFils: paid.reduce((s, r) => s + r.discountFils, 0),
    discounts: [...discountMap.entries()].sort(([a], [b]) => a - b).map(([pct, v]) => ({ pct, count: v.count, totalFils: v.totalFils })),
    cashSalesFils,
    cashInFils,
    cashOutEntryFils,
    expectedCashFils,
    countedFils,
    differenceFils: countedFils - expectedCashFils,
    managerReason: "",
    reasonOption: "",
    denominations: counted,
    cashInEntries,
    cashOutEntries,
    openOrdersCount: open.length,
    openOrdersTotalFils: open.reduce((s, r) => s + r.totalFils, 0),
    voidBills: voided.map(toSummaryBill),
    voidTotalFils: voided.reduce((s, r) => s + r.totalFils, 0),
    cancelledOrders: cancelled.map(toSummaryBill),
    cancelledTotalFils: cancelled.reduce((s, r) => s + r.totalFils, 0)
  };
}
var STARTER = [
  { category: "Regular Donuts", items: [
    ["Box Of 3 Regular Donuts", 1700],
    ["Box Of 6 Regular Donuts", 2950],
    ["Box Of 12 Regular Donut", 4550],
    ["Glaze Donuts Half Dozen Box", 2200],
    ["Glaze Donuts Box", 3800],
    ["Glaze", 700],
    ["Happy Cereal", 700],
    ["Don Mocha", 700],
    ["Halwa", 700],
    ["Lotus ring", 700],
    ["White Chocolate", 700],
    ["Dark Choco", 700],
    ["Pistachio Ring", 700],
    ["Classic", 700],
    ["Strawberry Jam Tart", 700],
    ["Strawberry Peanut butter", 700],
    ["Nutella Ring", 700],
    ["Strawberry Puree", 700]
  ] },
  { category: "Special Donuts", items: [
    ["Nutella Eruption", 800],
    ["Nutella Tart", 800],
    ["Oreo", 800],
    ["Have A Break", 800],
    ["Lotus Explosion", 800],
    ["Strawberry Puree Tart", 800],
    ["Belgian choco", 800],
    ["Kunafa Donut", 800],
    ["Red Velvet", 800],
    ["Maybe Nut", 800],
    ["BlueBerry Velvet", 800],
    ["Crunch Trio", 1900],
    ["Box Of 3 Special Donut", 1900],
    ["Box Of 6 Special Donuts", 3500],
    ["Box Of 12 Special Donut", 5600]
  ] },
  { category: "Signature Long Donuts", items: [
    ["Signature Long Mocha", 900],
    ["Signature Blueberry Velvet", 900],
    ["Signature Red Velvet", 900],
    ["Signature Long Lotus", 900],
    ["Signature Long Nutella", 900]
  ] },
  { category: "Mixed Boxes", items: [
    ["Big Super Saver Box", 9350],
    ["Lofty Mix Box", 8500],
    ["24 Mini Premium Assorted Donuts", 8500],
    ["Lofty Bites", 4500]
  ] },
  { category: "Zingibari Kunafa", items: [
    ["Giant Zingibari Kunafa Donut Box", 7500],
    ["Zingibari Kunafa Donuts", 4500]
  ] },
  { category: "Mini Premium Donuts", items: [
    ["12 Mini Premium Assorted Donuts", 4500]
  ] },
  { category: "Mini Balls", items: [
    ["6 Pieces Nutella Mini Balls", 1700],
    ["6 Pieces Pistachio Mini Balls", 1800],
    ["6 Pieces Custard Mini Balls", 1600],
    ["6 Pieces Lotus Mini Balls", 1700],
    ["Blue Berry Velvet Mini Balls", 1600]
  ] },
  { category: "Ice Cream Donut Cup", items: [
    ["Kunafa Pistachio Donut Ice Cream with Nutella Topping (Single)", 2000],
    ["Kunafa Pistachio Donut Ice Cream with Nutella Topping (Double)", 2600],
    ["Lotus In Cup (Single)", 1700],
    ["Lotus In Cup (Double)", 2200],
    ["Nutella Chocolate Ice Cream (Single)", 1700],
    ["Nutella Chocolate Ice Cream (Double)", 2200],
    ["Kunafa Donut with Pistachio Ice Cream and Pistachio Layer (Single)", 2000],
    ["Kunafa Donut with Pistachio Ice Cream and Pistachio Layer (Double)", 2600]
  ] },
  { category: "Hot Coffee", items: [
    ["Cappuccino (Small)", 1200],
    ["Cappuccino (Medium)", 1400],
    ["Latte (Small)", 1200],
    ["Latte (Medium)", 1400],
    ["Cortado", 1200],
    ["Flat White", 1100],
    ["Caramel Macchiato (Small)", 1400],
    ["Caramel Macchiato (Medium)", 1600],
    ["Espresso Macchiato (Small)", 1200],
    ["Espresso Macchiato (Medium)", 1400],
    ["Hot Spanish Latte (Small)", 1300],
    ["Hot Spanish Latte (Medium)", 1500],
    ["Espresso", 1100],
    ["Hot Americano (Small)", 1100],
    ["Hot Americano (Medium)", 1300],
    ["Hot Matcha (Small)", 1700],
    ["Hot Matcha (Medium)", 2000],
    ["Hot V60", 2000]
  ] },
  { category: "Ice Coffee", items: [
    ["Ice Spanish Latte (Small)", 1500],
    ["Ice Spanish Latte (Medium)", 1800],
    ["Ice Americano (Small)", 1400],
    ["Ice Americano (Medium)", 1700],
    ["Ice White Mocha (Small)", 1600],
    ["Ice White Mocha (Medium)", 1900],
    ["Ice Matcha (Small)", 1700],
    ["Ice Matcha (Medium)", 2000],
    ["Cold V60", 2100],
    ["Ice Caramel Macchiato (Small)", 1600],
    ["Ice Caramel Macchiato (Medium)", 1900],
    ["Rose Ice Shaken (Small)", 1700],
    ["Rose Ice Shaken (Medium)", 2000],
    ["Ice Latte (Small)", 1500],
    ["Ice Latte (Medium)", 1800],
    ["Ice Cappuccino (Small)", 1500],
    ["Ice Cappuccino (Medium)", 1800],
    ["Lofty Signature (Small)", 1700],
    ["Lofty Signature (Medium)", 2000]
  ] },
  { category: "Frappe", items: [
    ["Vanilla Frappe (Small)", 1700],
    ["Vanilla Frappe (Medium)", 2000],
    ["Chocolate Frappe (Small)", 1700],
    ["Chocolate Frappe (Medium)", 2000],
    ["Cookies And Cream Frappe (Small)", 1700],
    ["Cookies And Cream Frappe (Medium)", 2000],
    ["Caramel Frappe (Small)", 1700],
    ["Caramel Frappe (Medium)", 2000]
  ] },
  { category: "Milkshake", items: [
    ["Cookies And Cream Shake (Small)", 1800],
    ["Cookies And Cream Shake (Medium)", 2100],
    ["Lotus Shake (Small)", 2100],
    ["Lotus Shake (Medium)", 2600],
    ["Nutella Milkshake (Small)", 2100],
    ["Nutella Milkshake (Medium)", 2600],
    ["Pistachio Milkshake (Small)", 2100],
    ["Pistachio Milkshake (Medium)", 2600],
    ["Strawberry Milkshake (Small)", 1800],
    ["Strawberry Milkshake (Medium)", 2100]
  ] },
  { category: "Mojitos & Red Bull", items: [
    ["Blue Lagoon Mojito (Stream)", 1500],
    ["Blue Lagoon Mojito (Red Bull)", 2400],
    ["Strawberry Mojito (Stream)", 1500],
    ["Strawberry Mojito (Red Bull)", 2400],
    ["Peach Mojito (Stream)", 1500],
    ["Peach Mojito (Red Bull)", 2400],
    ["Vimto Mojito (Stream)", 1500],
    ["Vimto Mojito (Red Bull)", 2400],
    ["Watermelon Mojito (Stream)", 1500],
    ["Watermelon Mojito (Red Bull)", 2400],
    ["Passion Fruit Mojito (Stream)", 1500],
    ["Passion Fruit Mojito (Red Bull)", 2400],
    ["Red Bull", 1600],
    ["Red Bull Sugar Free", 1600]
  ] },
  { category: "Fresh Juice", items: [
    ["Orange Juice (Small)", 1300],
    ["Orange Juice (Medium)", 1600],
    ["Lemon Juice (Small)", 1300],
    ["Lemon Juice (Medium)", 1600]
  ] },
  { category: "Cold Drink", items: [
    ["Water", 100]
  ] },
  { category: "Sandwiches", items: [
    ["4 Cheese Sandwich", 1200],
    ["Pesto Grilled Chicken", 1500],
    ["Halloumi Sandwich", 1500],
    ["3 Cheese Sandwich", 1000],
    ["Barbecue Chicken Sandwich", 1500]
  ] },
  { category: "Pastry", items: [
    ["Round Croissant Pistachio", 2000],
    ["Round Croissant Nutella", 1800],
    ["Croissant", 650],
    ["Choco Twist", 750],
    ["Cinnamon Roll", 650]
  ] },
  { category: "Extra Flavors", items: [
    ["Vanilla Flavor", 200],
    ["Hazelnut Flavor", 200],
    ["Caramel Flavor", 200],
    ["Whip Cream", 200],
    ["Chocolate Flavor", 500],
    ["Chocolate Sauce", 300],
    ["Caramel Sauce", 300]
  ] }
];
async function offlineModeEnabled(_ctx) {
  return true;
}
var paymentMethodSchema = object({
  name: string2(),
  active: boolean2()
});
var DEFAULT_PAYMENT_METHODS = [
  "Cash",
  "Card",
  "BenefitPay",
  "Apple Pay",
  "Talabat",
  "Jahez",
  "Keeta"
].map((name) => ({ name, active: true }));
async function loadPaymentMethods(ctx) {
  const raw = await storedSetting(ctx, "paymentMethodsJson");
  if (!raw)
    return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed))
      throw new Error("not a list");
    const seen = new Set;
    const methods = [];
    for (const entry of parsed) {
      if (typeof entry !== "object" || entry === null)
        continue;
      const name = typeof entry.name === "string" ? entry.name.trim().slice(0, 30) : "";
      const seenKey = name.replace(/\s+/g, " ").toLowerCase();
      if (!name || seen.has(seenKey))
        continue;
      seen.add(seenKey);
      methods.push({
        name,
        active: entry.active !== false
      });
    }
    if (methods.length === 0)
      throw new Error("empty list");
    const cashIndex = methods.findIndex((m) => m.name.toLowerCase() === "cash");
    if (cashIndex === -1) {
      methods.unshift({ name: "Cash", active: true });
    } else {
      const [cash] = methods.splice(cashIndex, 1);
      if (cash)
        methods.unshift({ name: "Cash", active: true });
    }
    return methods;
  } catch {
    return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  }
}
async function savePaymentMethods(ctx, methods) {
  await saveSetting(ctx, "paymentMethodsJson", JSON.stringify(methods));
  ctx.invalidateQueries();
  return methods;
}
var notificationChannelSchema = object({
  push: boolean2(),
  email: boolean2()
});
var notificationSettingsSchema = object({
  voidBillApproval: notificationChannelSchema,
  cashShortOver: notificationChannelSchema,
  branchOffline: notificationChannelSchema,
  lowStock: notificationChannelSchema,
  dailySalesReport: notificationChannelSchema
});
var DEFAULT_NOTIFICATION_SETTINGS = {
  voidBillApproval: { push: true, email: false },
  cashShortOver: { push: true, email: false },
  branchOffline: { push: true, email: false },
  lowStock: { push: true, email: false },
  dailySalesReport: { push: true, email: false }
};
async function loadNotificationSettings(ctx) {
  const raw = await storedSetting(ctx, "notificationSettingsJson");
  if (!raw)
    return structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
  try {
    const stored = JSON.parse(raw);
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const merged = structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
      for (const kind of Object.keys(DEFAULT_NOTIFICATION_SETTINGS)) {
        const channel = notificationChannelSchema.safeParse(stored[kind]);
        if (channel.success)
          merged[kind] = channel.data;
      }
      return merged;
    }
  } catch {}
  return structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
}
var themeIdSchema = _enum([
  "green",
  "blue",
  "sky",
  "teal",
  "purple",
  "pink",
  "red",
  "orange",
  "yellow",
  "brown",
  "black",
  "white"
]);
var themeSettingsSchema = object({
  mainTheme: themeIdSchema.default("green"),
  ownerTheme: themeIdSchema,
  branchTheme: themeIdSchema,
  locked: boolean2().default(false)
});
var DEFAULT_THEME_SETTINGS = {
  mainTheme: "green",
  ownerTheme: "green",
  branchTheme: "green",
  locked: false
};
async function loadThemeSettings(ctx) {
  const raw = await storedSetting(ctx, "themeSettingsJson");
  if (!raw)
    return { ...DEFAULT_THEME_SETTINGS };
  try {
    const stored = JSON.parse(raw);
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const main = themeIdSchema.safeParse(stored.mainTheme);
      const owner = themeIdSchema.safeParse(stored.ownerTheme);
      const branch = themeIdSchema.safeParse(stored.branchTheme);
      return {
        mainTheme: main.success ? main.data : "green",
        ownerTheme: owner.success ? owner.data : "green",
        branchTheme: branch.success ? branch.data : "green",
        locked: stored.locked === true
      };
    }
  } catch {}
  return { ...DEFAULT_THEME_SETTINGS };
}
var BACKUP_TABLES = [
  { name: "categories", table: categories },
  { name: "items", table: items },
  { name: "itemIngredients", table: itemIngredients },
  { name: "bills", table: bills },
  { name: "billLines", table: billLines },
  { name: "billIngredientUsage", table: billIngredientUsage },
  { name: "settings", table: settings },
  { name: "cashMovements", table: cashMovements },
  { name: "voidApprovals", table: voidApprovals },
  { name: "cashSummaries", table: cashSummaries },
  { name: "managerExpenses", table: managerExpenses },
  { name: "staff", table: staff },
  { name: "attendance", table: attendance },
  { name: "staffPunches", table: staffPunches },
  { name: "stockItems", table: stockItems },
  { name: "suppliers", table: suppliers },
  { name: "wasteLog", table: wasteLog },
  { name: "refunds", table: refunds },
  { name: "dailyInventorySheets", table: dailyInventorySheets },
  { name: "dailyInventoryLines", table: dailyInventoryLines },
  { name: "inventoryCatalog", table: inventoryCatalog },
  { name: "additionalOrders", table: additionalOrders },
  { name: "inventoryReceipts", table: inventoryReceipts },
  { name: "storeStockItems", table: storeStockItems },
  { name: "purchaseRequests", table: purchaseRequests },
  { name: "sentInventory", table: sentInventory }
];
var BACKUP_DATE_KEYS = new Set([
  "createdAt",
  "closedAt",
  "updatedAt",
  "submittedAt",
  "editedAt",
  "receivedAt",
  "punchedAt",
  "pickupReadyAt",
  "pickupDoneAt"
]);
var BACKUP_CREDENTIAL_SETTING_KEYS = new Set([
  "managerPassword",
  "managerEmail",
  "managerPhone",
  "accountsPassword",
  "accountsEmail",
  "accountsPhone",
  "storePassword",
  "storeEmail",
  "storePhone",
  "clearNotificationsPassword",
  "dataEpoch"
]);
var BACKUP_CREDENTIAL_SETTING_PREFIXES = [
  "shiftClaim:",
  "branchPw:",
  "branchEmail:",
  "branchPhone:",
  "workerPin:",
  "managerCode:"
];
function isBackupCredentialSettingKey(key) {
  return typeof key === "string" && (BACKUP_CREDENTIAL_SETTING_KEYS.has(key) || BACKUP_CREDENTIAL_SETTING_PREFIXES.some((p) => key.startsWith(p)));
}
function scrubBranchPhonesInTables(tables) {
  const settings2 = tables["settings"];
  if (Array.isArray(settings2)) {
    tables["settings"] = settings2.filter((row) => !(typeof row === "object" && row !== null && isBackupCredentialSettingKey(row.key)));
    for (const row of tables["settings"]) {
      if (typeof row === "object" && row !== null && row.key === "vatTrn") {
        row.value = VAT_TRN;
      }
      if (typeof row === "object" && row !== null && row.key === "branchesJson" && typeof row.value === "string") {
        try {
          const list = JSON.parse(row.value);
          if (Array.isArray(list)) {
            row.value = JSON.stringify(list.map((b) => typeof b === "object" && b !== null && typeof b.billBase === "number" ? { ...b, phone: demoPhoneForBillBase(b.billBase) } : b));
          }
        } catch {}
      }
    }
  }
  const summaries = tables["cashSummaries"];
  if (Array.isArray(summaries)) {
    for (const row of summaries) {
      if (typeof row === "object" && row !== null && typeof row.snapshot === "string" && row.snapshot) {
        try {
          const snap = JSON.parse(row.snapshot);
          if (snap.branch && typeof snap.branch.billBase === "number") {
            snap.branch = withDemoBranchPhone(snap.branch);
            row.snapshot = JSON.stringify(snap);
          }
        } catch {}
      }
    }
  }
  return tables;
}
function scrubBackupContent(content) {
  try {
    const parsed = JSON.parse(content);
    if (!parsed.tables)
      return content;
    parsed.tables = scrubBranchPhonesInTables(parsed.tables);
    return JSON.stringify(parsed);
  } catch {
    return content;
  }
}
async function buildFullBackup(ctx) {
  const db = ctx.db();
  const tables = {};
  for (const { name, table } of BACKUP_TABLES) {
    const rows = await db.select().from(table);
    tables[name] = rows;
  }
  const scrubbed = scrubBranchPhonesInTables(tables);
  const totalRecords = Object.values(scrubbed).reduce((sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0), 0);
  const now = new Date;
  return {
    content: JSON.stringify({
      app: "lofty-pos",
      kind: "full-backup",
      version: 1,
      createdAt: now.toISOString(),
      tables: scrubbed
    }),
    totalRecords,
    createdAt: now
  };
}
function dailyBackupInfo(row) {
  return {
    id: row.id,
    backupDate: row.backupDate,
    kind: row.kind,
    totalRecords: row.totalRecords,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}
async function listDailyBackups(ctx) {
  const db = ctx.db();
  const rows = await db.select({
    id: dailyBackups.id,
    backupDate: dailyBackups.backupDate,
    kind: dailyBackups.kind,
    totalRecords: dailyBackups.totalRecords,
    sizeBytes: dailyBackups.sizeBytes,
    createdAt: dailyBackups.createdAt,
    updatedAt: dailyBackups.updatedAt
  }).from(dailyBackups).where(inArray(dailyBackups.kind, [
    "daily",
    "weekly",
    "before-restore"
  ])).orderBy(desc(dailyBackups.id));
  return rows.map((row) => ({
    id: row.id,
    backupDate: row.backupDate,
    kind: row.kind,
    totalRecords: row.totalRecords,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }));
}
function backupPeriodKeys(now) {
  const bh = new Date(now.getTime() + BH_OFFSET_MS);
  const y = bh.getUTCFullYear();
  const m = bh.getUTCMonth();
  const d = bh.getUTCDate();
  const keyOf = (date) => date.toISOString().slice(0, 10);
  const monday = new Date(Date.UTC(y, m, d - (bh.getUTCDay() + 6) % 7));
  return {
    daily: keyOf(new Date(Date.UTC(y, m, d))),
    weekly: keyOf(monday)
  };
}
async function ensurePeriodBackups(ctx, force) {
  const db = ctx.db();
  const periods = backupPeriodKeys(new Date);
  const kinds = ["daily", "weekly"];
  const existingByKind = new Map;
  for (const kind of kinds) {
    const row = (await db.select().from(dailyBackups).where(eq(dailyBackups.backupDate, periods[kind]))).find((r) => r.kind === kind);
    if (row)
      existingByKind.set(kind, row);
  }
  const needs = kinds.filter((kind) => {
    const existing = existingByKind.get(kind);
    return force || !existing || Date.now() - existing.updatedAt.getTime() > 30 * 60 * 1000;
  });
  let daily = existingByKind.get("daily");
  if (needs.length === 0 && daily) {
    return { daily: dailyBackupInfo(daily), periods, made: false };
  }
  const backup = await buildFullBackup(ctx);
  const sizeBytes = new TextEncoder().encode(backup.content).length;
  for (const kind of needs) {
    const existing = existingByKind.get(kind);
    if (existing) {
      await db.update(dailyBackups).set({
        content: backup.content,
        totalRecords: backup.totalRecords,
        sizeBytes,
        updatedAt: backup.createdAt
      }).where(eq(dailyBackups.id, existing.id));
      if (kind === "daily") {
        daily = {
          ...existing,
          content: backup.content,
          totalRecords: backup.totalRecords,
          sizeBytes,
          updatedAt: backup.createdAt
        };
      }
    } else {
      const inserted = await db.insert(dailyBackups).values({
        backupDate: periods[kind],
        kind,
        content: backup.content,
        totalRecords: backup.totalRecords,
        sizeBytes,
        createdAt: backup.createdAt,
        updatedAt: backup.createdAt
      }).returning();
      const row = inserted[0];
      if (!row)
        throw new Error("Backup could not be made. Try again.");
      if (kind === "daily")
        daily = row;
    }
  }
  if (!daily)
    throw new Error("Backup could not be made. Try again.");
  await saveSetting(ctx, "lastBackupAt", backup.createdAt.toISOString());
  return { daily: dailyBackupInfo(daily), periods, made: needs.length > 0 };
}
async function saveBeforeRestoreBackup(ctx) {
  const db = ctx.db();
  const backup = await buildFullBackup(ctx);
  await db.insert(dailyBackups).values({
    backupDate: bahrainDayKey(backup.createdAt),
    kind: "before-restore",
    content: backup.content,
    totalRecords: backup.totalRecords,
    sizeBytes: new TextEncoder().encode(backup.content).length,
    createdAt: backup.createdAt,
    updatedAt: backup.createdAt
  });
}
function parseBackupContent(content) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("This is not a Lofty POS backup file.");
  }
  if (parsed.app !== "lofty-pos" || parsed.kind !== "full-backup" || !parsed.tables) {
    throw new Error("This is not a Lofty POS backup file.");
  }
  return { tables: parsed.tables };
}
async function restoreBackupTables(ctx, tables, keepToken = "") {
  tables = scrubBranchPhonesInTables(tables);
  const db = ctx.db();
  const badFile = () => {
    throw new Error("This backup file is damaged, so nothing was restored and no data was changed. Choose a good Lofty POS backup file.");
  };
  const prepared = [];
  let totalRecords = 0;
  for (const { name, table } of BACKUP_TABLES) {
    if (!(name in tables))
      continue;
    const raw = tables[name];
    if (!Array.isArray(raw))
      badFile();
    const columns = table;
    const columnNames = Object.keys(columns).filter((k) => typeof columns[k] === "object" && columns[k] !== null);
    const seenIds = new Set;
    const seenUnique = new Set;
    const rows = [];
    for (const row of raw) {
      if (typeof row !== "object" || row === null || Array.isArray(row))
        badFile();
      const src = row;
      const out = {};
      for (const key of columnNames) {
        if (!(key in src))
          continue;
        const value = src[key];
        const col = columns[key];
        if (value === null) {
          if (col?.notNull)
            badFile();
          out[key] = null;
          continue;
        }
        if (col?.dataType === "date" || BACKUP_DATE_KEYS.has(key)) {
          const d = typeof value === "string" || typeof value === "number" ? new Date(value) : new Date(Number.NaN);
          if (Number.isNaN(d.getTime()))
            badFile();
          out[key] = d;
        } else if (col?.dataType === "number") {
          if (typeof value !== "number" || !Number.isFinite(value))
            badFile();
          out[key] = value;
        } else if (col?.dataType === "string") {
          if (typeof value !== "string")
            badFile();
          out[key] = value;
        } else {
          out[key] = value;
        }
      }
      for (const key of columnNames) {
        const col = columns[key];
        if (col?.notNull && !col.hasDefault && !(key in out))
          badFile();
      }
      if ("id" in out) {
        if (seenIds.has(out.id))
          badFile();
        seenIds.add(out.id);
      }
      if (name === "settings" && "key" in out) {
        if (seenIds.has(`key:${String(out.key)}`))
          badFile();
        seenIds.add(`key:${String(out.key)}`);
      }
      const uniqueKey = name === "attendance" ? `${String(out.staffId)}|${String(out.attDate)}` : name === "dailyInventorySheets" ? `${String(out.branchCode)}|${String(out.invDate)}` : "";
      if (uniqueKey) {
        if (seenUnique.has(uniqueKey))
          badFile();
        seenUnique.add(uniqueKey);
      }
      rows.push(out);
    }
    prepared.push({ table, rows });
    totalRecords += rows.length;
  }
  if (prepared.length === 0)
    badFile();
  const keptSettings = (await db.select().from(settings)).filter((row) => isBackupCredentialSettingKey(row.key));
  for (const { table } of [...prepared].reverse()) {
    await db.delete(table);
  }
  for (const { table, rows } of prepared) {
    for (let i = 0;i < rows.length; i += 100) {
      await db.insert(table).values(rows.slice(i, i + 100));
    }
  }
  for (const row of keptSettings) {
    await db.insert(settings).values({ key: row.key, value: row.value }).onConflictDoUpdate({
      target: settings.key,
      set: { value: row.value }
    });
  }
  await db.delete(settings).where(sql`key LIKE 'shiftClaim:%'`);
  const keep = keepToken ? await findAuthSession(ctx, keepToken) : null;
  await revokeSessions(ctx, { exceptId: keep?.id });
  await logSecurityEvent(ctx, {
    kind: "backup_restored",
    role: "manager",
    title: "Backup restored",
    detail: "All other login sessions were ended."
  });
  ctx.invalidateQueries();
  return totalRecords;
}
async function notificationRoleOf(ctx, token) {
  if (await isManagerToken(ctx, token))
    return "manager";
  if (await accountsAuthKind(ctx, token) !== null)
    return "accounts";
  if (await isStoreToken(ctx, token))
    return "store";
  return null;
}
async function clearedNotificationIds(ctx, role) {
  try {
    const raw = await storedSetting(ctx, `notificationsCleared:${role}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set;
  }
}
async function buildNotifications(ctx, role) {
  const isManager = role === "manager";
  const isAccounts = role === "accounts";
  const isStore = role === "store";
  const db = ctx.db();
  const branches = await loadBranches(ctx);
  const todayKey = bahrainDayKey(new Date);
  const todayStart = bahrainDayStart(0);
  const bdLabel = (fils) => `BD ${(Math.abs(fils) / 1000).toFixed(3)}`;
  const branchLabel = (code) => code ? `Lofty ${branchNameOf(code, branches)} Branch` : "";
  const list = [];
  const push = (n) => list.push({
    priority: "info",
    detail: "",
    branchCode: "",
    branchName: "",
    target: "",
    amountFils: 0,
    createdAt: todayStart.toISOString(),
    ...n
  });
  const itemsDetail = (raw) => {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed))
        return "";
      return parsed.map((it) => {
        const row = it;
        const name = String(row.itemName ?? "").trim();
        const qty = String(row.requiredText ?? row.receivedText ?? row.quantityText ?? "").trim();
        return name ? qty ? `${name} — ${qty}` : name : "";
      }).filter(Boolean).slice(0, 6).join(", ");
    } catch {
      return "";
    }
  };
  if (isManager) {
    const rows = await db.select().from(voidApprovals).where(eq(voidApprovals.status, "pending")).orderBy(desc(voidApprovals.id)).limit(30);
    const billIds = [
      ...new Set(rows.map((r) => r.billId).filter((id) => id > 0))
    ];
    const billRows = billIds.length ? await db.select().from(bills).where(inArray(bills.id, billIds)) : [];
    const billById = new Map(billRows.map((b) => [b.id, b]));
    const recentSummaries = await db.select().from(cashSummaries).orderBy(desc(cashSummaries.id)).limit(60);
    for (const r of rows) {
      const live = await loadVoidApproval(ctx, r.id);
      if (!live || live.status !== "pending")
        continue;
      const base = {
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, branches),
        target: "approvals",
        priority: "urgent",
        createdAt: r.createdAt.toISOString()
      };
      if (r.kind === "cashout") {
        const alreadySaved = recentSummaries.some((s) => s.branchCode === r.branchCode && s.countedFils === r.countedFils && s.expectedFils === r.expectedFils && s.differenceFils === r.differenceFils && Math.abs(s.createdAt.getTime() - r.createdAt.getTime()) < 10 * 60 * 1000);
        if (alreadySaved)
          continue;
        const shortOver = r.differenceFils < 0 ? `SHORT by ${bdLabel(r.differenceFils)}` : `OVER by ${bdLabel(r.differenceFils)}`;
        push({
          ...base,
          id: `approval:${r.id}`,
          kind: "cashout-approval",
          title: `Cash Out problem — ${shortOver}`,
          detail: `${branchLabel(r.branchCode)} · Counted ${bdLabel(r.countedFils)} · Expected ${bdLabel(r.expectedFils)} · Waiting for manager code.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}${r.managerReason.trim() ? ` ${r.managerReason.trim()}` : " Branch has not written the Reason / Incident Report yet."}`,
          amountFils: r.differenceFils
        });
      } else if (r.kind === "logout") {
        continue;
      } else {
        const bill = billById.get(r.billId);
        if (!bill || bill.status !== "paid" && bill.status !== "open")
          continue;
        const isCancel = bill.status === "open";
        push({
          ...base,
          id: `approval:${r.id}`,
          kind: isCancel ? "cancel-approval" : "void-approval",
          title: isCancel ? "Cancel Order waiting for manager" : "Void Bill waiting for manager",
          detail: `${branchLabel(r.branchCode)} · Bill ${bill.billNo} · ${bill.orderType} · ${bdLabel(bill.totalFils)} · Waiting for manager code.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}`,
          amountFils: bill.totalFils
        });
      }
    }
  }
  if (!isStore) {
    const approvedRows = await db.select().from(voidApprovals).where(and(eq(voidApprovals.kind, "cashout"), eq(voidApprovals.status, "approved"))).orderBy(desc(voidApprovals.id)).limit(20);
    if (approvedRows.length) {
      const recentSummaries = await db.select().from(cashSummaries).orderBy(desc(cashSummaries.id)).limit(60);
      for (const r of approvedRows) {
        const alreadySaved = recentSummaries.some((sum) => sum.branchCode === r.branchCode && sum.countedFils === r.countedFils && sum.expectedFils === r.expectedFils && sum.differenceFils === r.differenceFils && sum.createdAt.getTime() >= r.createdAt.getTime() - 10 * 60 * 1000);
        if (alreadySaved)
          continue;
        const shortOver = r.differenceFils < 0 ? `SHORT by ${bdLabel(r.differenceFils)}` : `OVER by ${bdLabel(r.differenceFils)}`;
        push({
          id: `cashout-approved:${r.id}`,
          kind: "cashout-approved",
          priority: "urgent",
          title: `${branchNameOf(r.branchCode, branches)} Branch Cash Out ${shortOver} — Manager approved`,
          detail: `${branchLabel(r.branchCode)} · Counted ${bdLabel(r.countedFils)} · Expected ${bdLabel(r.expectedFils)} · Manager approved — waiting for the branch to press Finish Cash Out. This notification and the Cash Out data stay here; the full Cash Out bill saves in Cash Out Bills on Finish.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}${r.managerReason.trim() ? ` ${r.managerReason.trim()}` : ""}`,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, branches),
          target: "cashout",
          amountFils: r.differenceFils,
          createdAt: r.updatedAt.toISOString()
        });
      }
    }
  }
  if (isManager) {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const securityKinds = new Set([
      "login_failed",
      "login_locked",
      "password_changed",
      "code_changed",
      "pin_changed",
      "two_factor_on",
      "two_factor_off",
      "clear_notifications_failed",
      "session_revoked",
      "logout_all",
      "session_locked",
      "cashout_offline_review",
      "offline_bill_review"
    ]);
    const eventRows = await db.select().from(securityEvents).orderBy(desc(securityEvents.id)).limit(80);
    for (const event of eventRows) {
      if (!securityKinds.has(event.kind))
        continue;
      if (event.createdAt.getTime() < weekAgo.getTime())
        continue;
      push({
        id: `security:${event.id}`,
        kind: `security-${event.kind}`,
        priority: event.kind === "login_locked" || event.kind === "clear_notifications_failed" ? "urgent" : "warning",
        title: event.title,
        detail: event.detail,
        branchCode: event.branchCode,
        branchName: event.branchCode ? branchNameOf(event.branchCode, branches) : "",
        target: "security",
        createdAt: event.createdAt.toISOString()
      });
    }
  }
  if (isManager) {
    const presenceRows = await ensureBranchPresence(ctx, branches);
    const now = new Date;
    const weekAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const bhTime = (d) => d.toLocaleString("en-GB", {
      timeZone: "Asia/Bahrain",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
    for (const row of presenceRows) {
      const name = branchNameOf(row.branchCode, branches);
      const { status, offlineSince } = presenceStatus(row, now);
      const offlineAt = status === "offline" ? offlineSince : row.lastOfflineAt && row.lastOnlineAt && row.lastOfflineAt.getTime() < row.lastOnlineAt.getTime() ? row.lastOfflineAt : null;
      if (offlineAt && offlineAt.getTime() > weekAgoMs) {
        push({
          id: `branch-offline:${row.branchCode}:${offlineAt.getTime()}`,
          kind: "branch-offline",
          priority: "urgent",
          title: `${name} Branch is offline`,
          detail: `${branchLabel(row.branchCode)} · Last seen ${bhTime(new Date(offlineAt.getTime() - BRANCH_OFFLINE_AFTER_MS))}`,
          branchCode: row.branchCode,
          branchName: name,
          target: "branches",
          createdAt: offlineAt.toISOString()
        });
      }
      if (row.lastOnlineAt && row.lastOfflineAt && row.lastOnlineAt.getTime() > row.lastOfflineAt.getTime() && row.lastOnlineAt.getTime() > weekAgoMs) {
        push({
          id: `branch-online:${row.branchCode}:${row.lastOnlineAt.getTime()}`,
          kind: "branch-online",
          priority: "urgent",
          title: `${name} Branch is back online`,
          detail: `${branchLabel(row.branchCode)} · Online ${bhTime(row.lastOnlineAt)}`,
          branchCode: row.branchCode,
          branchName: name,
          target: "branches",
          createdAt: row.lastOnlineAt.toISOString()
        });
      }
    }
  }
  if (!isStore) {
    const refundRows = await db.select().from(refunds).where(ne(refunds.status, "paid")).orderBy(desc(refunds.id)).limit(20);
    for (const r of refundRows) {
      push({
        id: `refund:${r.id}:${r.status}`,
        kind: "refund-pending",
        priority: "warning",
        title: r.status === "approved" ? "Refund approved — still to pay" : "Refund pending",
        detail: `${branchLabel(r.branchCode)} · Bill ${r.billNo} · ${bdLabel(r.amountFils)}${r.reason ? ` · ${r.reason}` : ""} · ${r.refundDate}`,
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, branches),
        target: "refunds",
        amountFils: r.amountFils,
        createdAt: r.updatedAt.toISOString()
      });
    }
  }
  if (!isStore) {
    const summaryRows = await db.select().from(cashSummaries).orderBy(desc(cashSummaries.id)).limit(60);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    for (const s of summaryRows) {
      if (s.createdAt < weekAgo || s.differenceFils === 0)
        continue;
      push({
        id: `cashout-saved:${s.id}`,
        kind: "cashout-short-over",
        priority: "urgent",
        title: s.differenceFils < 0 ? `${branchNameOf(s.branchCode, branches)} Branch Cash Out SHORT by ${bdLabel(s.differenceFils)}` : `${branchNameOf(s.branchCode, branches)} Branch Cash Out OVER by ${bdLabel(s.differenceFils)}`,
        detail: `${branchLabel(s.branchCode)} · Counted ${bdLabel(s.countedFils)} · Expected ${bdLabel(s.expectedFils)}${s.workerName ? ` · ${s.workerName}` : ""}${s.reasonOption ? ` · Reason: ${s.reasonOption}` : ""}${s.managerReason ? ` · ${s.managerReason}` : ""}`,
        branchCode: s.branchCode,
        branchName: branchNameOf(s.branchCode, branches),
        target: "cashout",
        amountFils: s.differenceFils,
        createdAt: s.createdAt.toISOString()
      });
    }
  }
  if (!isStore) {
    const billRowsToday = [
      ...await db.select().from(bills).where(eq(bills.status, "void")).orderBy(desc(bills.id)),
      ...await db.select().from(bills).where(eq(bills.status, "cancelled")).orderBy(desc(bills.id)),
      ...await db.select().from(bills).where(eq(bills.status, "open")).orderBy(desc(bills.id))
    ].filter((b) => b.status === "open" || bahrainDayKey(b.closedAt ?? b.createdAt) === todayKey);
    const todayOf = (b) => bahrainDayKey(b.closedAt ?? b.createdAt) === todayKey;
    const groupBills = (status, kind, title, target) => {
      const rows = billRowsToday.filter((b) => b.status === status && todayOf(b));
      if (!rows.length)
        return;
      const total = rows.reduce((sum, b) => sum + b.totalFils, 0);
      const latest = rows[0];
      push({
        id: `${kind}:${todayKey}:${rows.length}:${total}`,
        kind,
        priority: "warning",
        title: `${title} today — ${rows.length}`,
        detail: `${bdLabel(total)} total · ${[...new Set(rows.map((b) => branchLabel(b.branchCode)))].join(", ")}`,
        target,
        amountFils: total,
        createdAt: (latest?.closedAt ?? latest?.createdAt ?? todayStart).toISOString()
      });
    };
    groupBills("void", "void-today", "Void Bills", isManager ? "void" : "bills");
    groupBills("cancelled", "cancelled-today", "Cancelled Orders", "bills");
    const openRows = billRowsToday.filter((b) => b.status === "open");
    if (openRows.length) {
      const total = openRows.reduce((sum, b) => sum + b.totalFils, 0);
      const newestOpen = openRows[0];
      push({
        id: `running:${openRows.length}:${newestOpen?.id ?? 0}`,
        kind: "running-orders",
        priority: "info",
        title: `Running Orders open — ${openRows.length}`,
        detail: `${bdLabel(total)} unpaid · ${[...new Set(openRows.map((b) => branchLabel(b.branchCode)))].join(", ")}`,
        target: isManager ? "running" : "bills",
        amountFils: total,
        createdAt: (newestOpen?.createdAt ?? todayStart).toISOString()
      });
    }
  }
  if (!isStore) {
    const supplierRows = await db.select().from(suppliers).orderBy(desc(suppliers.balanceDueFils));
    const dueRows = supplierRows.filter((s) => s.balanceDueFils > 0);
    if (dueRows.length) {
      const total = dueRows.reduce((sum, s) => sum + s.balanceDueFils, 0);
      push({
        id: `supplier-due:${dueRows.length}:${total}`,
        kind: "supplier-due",
        priority: "warning",
        title: `Supplier balance due — ${bdLabel(total)}`,
        detail: dueRows.slice(0, 5).map((s) => `${s.name} ${bdLabel(s.balanceDueFils)}`).join(", "),
        target: "suppliers",
        amountFils: total,
        createdAt: new Date(Math.max(...dueRows.map((s) => s.createdAt.getTime()))).toISOString()
      });
    }
  }
  const receiptRows = await db.select().from(inventoryReceipts).where(eq(inventoryReceipts.receiptDate, todayKey)).orderBy(desc(inventoryReceipts.id)).limit(10);
  for (const r of receiptRows) {
    push({
      id: `received:${r.id}`,
      kind: "inventory-received",
      title: "Received Inventory confirmed",
      detail: `${branchLabel(r.branchCode)}${itemsDetail(r.items) ? ` · ${itemsDetail(r.items)}` : ""}`,
      branchCode: r.branchCode,
      branchName: branchNameOf(r.branchCode, branches),
      target: isManager ? "stock" : isStore ? "received" : "inventoryReceived",
      createdAt: r.createdAt.toISOString()
    });
  }
  const sentRows = await db.select().from(sentInventory).where(eq(sentInventory.status, "sent")).orderBy(desc(sentInventory.id)).limit(10);
  for (const s of sentRows) {
    push({
      id: `sent-waiting:${s.id}`,
      kind: "inventory-sent-waiting",
      priority: "warning",
      title: "Stock sent — branch confirm waiting",
      detail: `Sent to ${branchLabel(s.branchCode)} on ${s.sendDate}${itemsDetail(s.items) ? ` · ${itemsDetail(s.items)}` : ""}`,
      branchCode: s.branchCode,
      branchName: branchNameOf(s.branchCode, branches),
      target: isManager ? "stock" : isStore ? "send" : "inventorySent",
      createdAt: s.createdAt.toISOString()
    });
  }
  const wasteRows = await db.select().from(wasteLog).where(eq(wasteLog.wasteDate, todayKey)).orderBy(desc(wasteLog.id));
  if (wasteRows.length) {
    const total = wasteRows.reduce((sum, w) => sum + w.lossFils, 0);
    push({
      id: `waste:${todayKey}:${wasteRows.length}:${total}`,
      kind: "waste-today",
      title: `Waste today — ${wasteRows.length} entr${wasteRows.length === 1 ? "y" : "ies"}`,
      detail: `Waste loss ${bdLabel(total)} · ${wasteRows.slice(0, 4).map((w) => w.itemName).join(", ")}`,
      target: isAccounts ? "profit" : "waste",
      amountFils: total,
      createdAt: (wasteRows[0]?.createdAt ?? todayStart).toISOString()
    });
  }
  if (!isStore) {
    const expenseRows = await db.select().from(managerExpenses).where(eq(managerExpenses.expenseDate, todayKey)).orderBy(desc(managerExpenses.id));
    if (expenseRows.length) {
      const total = expenseRows.reduce((sum, e) => sum + e.amountFils, 0);
      push({
        id: `expenses:${todayKey}:${expenseRows.length}:${total}`,
        kind: "expenses-today",
        title: `Expenses today — ${bdLabel(total)}`,
        detail: expenseRows.slice(0, 4).map((e) => `${e.name} ${bdLabel(e.amountFils)}`).join(", "),
        target: "expenses",
        amountFils: total,
        createdAt: (expenseRows[0]?.createdAt ?? todayStart).toISOString()
      });
    }
  }
  if (isManager || isStore) {
    const sheets = await db.select().from(dailyInventorySheets).where(and(eq(dailyInventorySheets.invDate, todayKey), eq(dailyInventorySheets.status, "submitted"))).orderBy(desc(dailyInventorySheets.id)).limit(20);
    if (sheets.length) {
      const lines = await db.select().from(dailyInventoryLines).where(inArray(dailyInventoryLines.sheetId, sheets.map((s) => s.id)));
      for (const s of sheets) {
        const required = lines.filter((l) => l.sheetId === s.id && (l.requiredMilli > 0 || l.requiredText.trim() !== ""));
        push({
          id: `inventory-sent:${s.id}`,
          kind: "inventory-submitted",
          title: "Daily Inventory sent",
          detail: `${branchLabel(s.branchCode)}${s.submittedBy ? ` · sent by ${s.submittedBy}` : ""}${required.length ? ` · ${required.length} item${required.length === 1 ? "" : "s"} required: ${required.slice(0, 5).map((l) => `${l.itemName}${l.requiredText.trim() ? ` — ${l.requiredText.trim()}` : ""}`).join(", ")}` : " · nothing required"}`,
          branchCode: s.branchCode,
          branchName: branchNameOf(s.branchCode, branches),
          target: isStore ? "received" : "stock",
          createdAt: (s.submittedAt ?? s.updatedAt).toISOString()
        });
        if (s.editCount > 0 && s.editedAt) {
          push({
            id: `inventory-edited:${s.id}:${s.editCount}`,
            kind: "inventory-edited",
            priority: "warning",
            title: "Daily Inventory edited",
            detail: `${branchLabel(s.branchCode)} · sent form edited and saved again${required.length ? ` · ${required.length} item${required.length === 1 ? "" : "s"} required: ${required.slice(0, 5).map((l) => `${l.itemName}${l.requiredText.trim() ? ` — ${l.requiredText.trim()}` : ""}`).join(", ")}` : " · nothing required"}`,
            branchCode: s.branchCode,
            branchName: branchNameOf(s.branchCode, branches),
            target: isStore ? "received" : "stock",
            createdAt: s.editedAt.toISOString()
          });
        }
      }
    }
    const stockRows = await db.select({
      id: stockItems.id,
      name: stockItems.name,
      branchCode: stockItems.branchCode,
      quantityMilli: stockItems.quantityMilli,
      unit: stockItems.unit,
      lowLimitMilli: stockItems.lowLimitMilli,
      updatedAt: stockItems.updatedAt
    }).from(stockItems);
    const lowByBranch = new Map;
    for (const r of stockRows) {
      if (r.lowLimitMilli <= 0 || r.quantityMilli > r.lowLimitMilli)
        continue;
      const arr = lowByBranch.get(r.branchCode) ?? [];
      arr.push(r);
      lowByBranch.set(r.branchCode, arr);
    }
    for (const [code, rows] of lowByBranch) {
      push({
        id: `low-stock:${code}:${rows.map((r) => r.id).join("-")}`,
        kind: "low-stock",
        priority: "warning",
        title: `Low stock — ${branchLabel(code)}`,
        detail: `${rows.length} item${rows.length === 1 ? "" : "s"} at or below the limit: ${rows.slice(0, 6).map((r) => `${r.name} ${qtyMilliLabel(r.quantityMilli)} ${r.unit}`).join(", ")}`,
        branchCode: code,
        branchName: branchNameOf(code, branches),
        target: "stock",
        createdAt: new Date(Math.max(...rows.map((r) => r.updatedAt.getTime()))).toISOString()
      });
    }
    const storeRows = await db.select().from(storeStockItems);
    const storeLow = storeRows.filter((r) => r.lowLimitMilli > 0 && r.quantityMilli <= r.lowLimitMilli);
    if (storeLow.length) {
      push({
        id: `store-low:${storeLow.map((r) => r.id).join("-")}`,
        kind: "store-low-stock",
        priority: "warning",
        title: `Store stock low — ${storeLow.length} item${storeLow.length === 1 ? "" : "s"}`,
        detail: storeLow.slice(0, 6).map((r) => `${r.name} ${r.quantityText.trim() || `${qtyMilliLabel(r.quantityMilli)} ${r.unit}`}${r.quantityMilli === 0 ? " (OUT OF STOCK)" : ""}`).join(", "),
        target: isStore ? "storeStock" : "stock",
        createdAt: new Date(Math.max(...storeLow.map((r) => r.updatedAt.getTime()))).toISOString()
      });
    }
    const purchaseRows = await db.select().from(purchaseRequests).where(ne(purchaseRequests.status, "received")).orderBy(desc(purchaseRequests.id)).limit(20);
    for (const p of purchaseRows) {
      push({
        id: `purchase:${p.id}:${p.status}`,
        kind: "purchase-required",
        priority: "warning",
        title: p.status === "ordered" ? "Purchase ordered — receiving waiting" : "Purchase Required — still to buy",
        detail: `${p.itemName}${p.quantityText.trim() ? ` — ${p.quantityText.trim()}` : ""}${p.supplierName ? ` · Supplier: ${p.supplierName}` : ""}`,
        target: isStore ? "purchase" : "stock",
        createdAt: p.updatedAt.toISOString()
      });
    }
  }
  if (isManager) {
    const staffRows = await db.select({ id: staff.id }).from(staff);
    if (staffRows.length) {
      const markedRows = await db.select({ id: attendance.id }).from(attendance).where(eq(attendance.attDate, todayKey));
      if (markedRows.length < staffRows.length) {
        push({
          id: `attendance:${todayKey}:${markedRows.length}`,
          kind: "attendance-pending",
          title: "Staff Check-In not marked today",
          detail: `${markedRows.length} of ${staffRows.length} staff marked — ${staffRows.length - markedRows.length} still to mark.`,
          target: "attendance",
          createdAt: todayStart.toISOString()
        });
      }
    }
  }
  if (!isStore) {
    const backupRows = await db.select({
      id: dailyBackups.id,
      backupDate: dailyBackups.backupDate,
      kind: dailyBackups.kind,
      totalRecords: dailyBackups.totalRecords,
      sizeBytes: dailyBackups.sizeBytes,
      createdAt: dailyBackups.createdAt,
      updatedAt: dailyBackups.updatedAt
    }).from(dailyBackups).where(inArray(dailyBackups.kind, ["daily", "weekly"])).orderBy(desc(dailyBackups.backupDate), desc(dailyBackups.id)).limit(40);
    const bhNow = new Date(Date.now() + BH_OFFSET_MS);
    const bhMinutes = bhNow.getUTCHours() * 60 + bhNow.getUTCMinutes();
    const dayCollected = bhMinutes >= 23 * 60 + 55;
    const mondayOffset = (bhNow.getUTCDay() + 6) % 7;
    const mondayKey = bahrainDayKey(new Date(todayStart.getTime() - mondayOffset * 24 * 60 * 60 * 1000));
    const weekCollected = mondayOffset === 6 && dayCollected;
    const dailyBackup = backupRows.find((b) => b.kind === "daily" && (b.backupDate < todayKey || b.backupDate === todayKey && dayCollected));
    const weeklyBackup = backupRows.find((b) => b.kind === "weekly" && (b.backupDate < mondayKey || b.backupDate === mondayKey && weekCollected));
    const sizeLabel = (bytes) => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    const backupDayLabel = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
    const collectedAt = (key, days, updatedAt) => {
      const end = new Date(new Date(`${key}T00:00:00Z`).getTime() - BH_OFFSET_MS + days * 24 * 60 * 60 * 1000);
      return (end.getTime() <= Date.now() ? end : updatedAt).toISOString();
    };
    if (dailyBackup) {
      push({
        id: `backup:daily:${dailyBackup.backupDate}`,
        kind: "backup-daily",
        title: "Daily backup complete — full day data collected",
        detail: `Full day data collected (${backupDayLabel(dailyBackup.backupDate)}) — Daily backup saved online · ${dailyBackup.totalRecords} records · ${sizeLabel(dailyBackup.sizeBytes)}. Tap to open Offline & Backup.`,
        target: "offline",
        createdAt: collectedAt(dailyBackup.backupDate, 1, dailyBackup.updatedAt)
      });
    }
    if (weeklyBackup) {
      push({
        id: `backup:weekly:${weeklyBackup.backupDate}`,
        kind: "backup-weekly",
        title: "Weekly backup complete — full week data collected",
        detail: `Full week data collected (week of ${backupDayLabel(weeklyBackup.backupDate)}) — Weekly backup saved online · ${weeklyBackup.totalRecords} records · ${sizeLabel(weeklyBackup.sizeBytes)}. Tap to open Offline & Backup.`,
        target: "offline",
        createdAt: collectedAt(weeklyBackup.backupDate, 7, weeklyBackup.updatedAt)
      });
    }
  }
  list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return list.slice(0, 80);
}
async function punchBill(ctx, branch, args) {
  const db = ctx.db();
  if (args.clientRef) {
    const existing = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), eq(bills.clientRef, args.clientRef))).limit(1);
    if (existing[0]) {
      if (existing[0].status === "paid")
        await snapshotIngredientUsage(ctx, existing[0].id, branch.code);
      return billWithLines(ctx, existing[0].id);
    }
  }
  const gateOpen = await cashEntryGate(ctx, branch, args.clientCreatedAt, args.clientRef);
  const subtotalFils = args.lines.reduce((sum, l) => sum + l.priceFils * l.qty, 0);
  const discountFils = Math.round(subtotalFils * args.discountPct / 100);
  const totalFils = subtotalFils - discountFils;
  const resolved = resolvePayment(args.payment, args.paidFils, args.splits, totalFils);
  const paidFils = resolved.paidFils;
  const changeFils = resolved.changeFils;
  const vatFils = totalFils - Math.round(totalFils / (1 + VAT_PCT / 100));
  const punchedAt = clientDate(args.clientCreatedAt);
  const [billRows, lineRows] = await db.batch([
    db.insert(bills).values({
      branchCode: branch.code,
      billNo: sql`(SELECT COALESCE(MAX(bill_no), ${branch.billBase - 1}) + 1 FROM bills WHERE branch_code = ${branch.code} AND bill_no >= ${branch.billBase} AND bill_no < ${branch.billBase + 1e5})`,
      orderType: args.orderType,
      payment: resolved.label,
      paymentSplits: totalFils > 0 ? JSON.stringify(resolved.splits) : "",
      subtotalFils,
      discountPct: args.discountPct,
      discountFils,
      totalFils,
      paidFils,
      changeFils,
      vatFils,
      note: args.note,
      status: "paid",
      clientRef: args.clientRef,
      shift: salesShiftOfDate(punchedAt),
      createdAt: punchedAt,
      closedAt: punchedAt
    }).returning(),
    db.insert(billLines).values(args.lines.map((line) => ({
      billId: sql`(SELECT MAX(id) FROM bills WHERE branch_code = ${branch.code})`,
      itemId: line.itemId,
      name: line.name,
      priceFils: line.priceFils,
      qty: line.qty
    }))).returning()
  ]);
  const bill = billRows[0];
  if (!bill)
    throw new Error("Bill could not be saved. Try again.");
  await snapshotIngredientUsage(ctx, bill.id, branch.code);
  if (!gateOpen) {
    await logOfflineEntryReview(ctx, branch, `Offline bill synced — Lofty ${branch.name} Branch`, `Bill ${bill.billNo} · BD ${(totalFils / 1000).toFixed(3)} · ${args.orderType} · Punched on the device while internet was off; the shift was closed on the server when it synced, so the sale was saved for manager review instead of being lost.`);
  }
  ctx.invalidateQueries();
  return toBill(bill, lineRows);
}
var LOAD_TEST_TAG = "LOADTEST-DEMO-20261217";
async function loadTestStatus(ctx) {
  const db = ctx.db();
  const branches = (await loadBranches(ctx)).filter((b) => b.active);
  const rows = await db.select().from(bills).where(eq(bills.note, LOAD_TEST_TAG));
  const perBranch = branches.map((branch) => {
    const mine = rows.filter((r) => r.branchCode === branch.code);
    const nos = mine.map((r) => r.billNo);
    return {
      code: branch.code,
      name: branch.name,
      bills: mine.length,
      totalFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
      firstBillNo: nos.length ? Math.min(...nos) : 0,
      lastBillNo: nos.length ? Math.max(...nos) : 0,
      duplicateBillNos: mine.length - new Set(nos).size
    };
  });
  const perPayment = LOAD_TEST_PAYMENTS.map((payment) => {
    const mine = rows.filter((r) => r.payment === payment);
    return {
      payment,
      bills: mine.length,
      totalFils: mine.reduce((sum, r) => sum + r.totalFils, 0)
    };
  });
  return {
    totalBills: rows.length,
    totalFils: rows.reduce((sum, r) => sum + r.totalFils, 0),
    perBranch,
    perPayment
  };
}
var LOAD_TEST_PAYMENTS = [
  "Cash",
  "Card",
  "Jahez",
  "Talabat",
  "Keeta",
  "Apple Pay",
  "BenefitPay"
];
async function loadStaffLateGraceMin(ctx) {
  const graceRaw = await storedSetting(ctx, "staffLateGraceMin");
  const grace = graceRaw.trim() === "" ? NaN : Number(graceRaw);
  return Number.isFinite(grace) && grace >= 0 && grace <= 120 ? Math.round(grace) : 15;
}
function dutyStartMinutes(value) {
  const m = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m)
    return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}
function lateByMinutes(firstIn, dutyStart) {
  const start = dutyStartMinutes(dutyStart);
  if (start === null)
    return 0;
  const bh = new Date(firstIn.getTime() + BH_OFFSET_MS);
  const t = bh.getUTCHours() * 60 + bh.getUTCMinutes() + bh.getUTCSeconds() / 60;
  let relevant = -Infinity;
  for (const candidate of [start - 1440, start, start + 1440]) {
    if (candidate <= t + 120 && candidate > relevant) {
      relevant = candidate;
    }
  }
  return Math.max(0, Math.round(t - relevant));
}
function staffPersonDay(person, punches, date, graceMin, now) {
  const sorted = [...punches].sort((a, b) => a.punchedAt.getTime() - b.punchedAt.getTime());
  const dayStartMs = Date.parse(`${date}T00:00:00Z`) - BH_OFFSET_MS;
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;
  const isToday = date === bahrainDayKey(now);
  const uptoMs = isToday ? now.getTime() : dayEndMs;
  const todayPunches = sorted.filter((p) => p.punchDate === date);
  const firstIn = todayPunches.find((p) => p.action === "in");
  const lastOut = [...todayPunches].reverse().find((p) => p.action === "out");
  const sessions = [];
  let openIn = null;
  let totalMinutes = 0;
  const overlapMinutes = (fromMs, toMs) => {
    const start = Math.max(fromMs, dayStartMs);
    const end = Math.min(toMs, dayEndMs);
    return end > start ? Math.round((end - start) / 60000) : 0;
  };
  for (const punch of sorted) {
    if (punch.punchedAt.getTime() > uptoMs && punch.punchDate !== date) {
      continue;
    }
    if (punch.action === "in") {
      if (openIn && punch.punchedAt.getTime() - openIn.punchedAt.getTime() > 24 * 60 * 60 * 1000) {
        const staleMinutes = overlapMinutes(openIn.punchedAt.getTime(), dayEndMs);
        if (openIn.punchDate === date || staleMinutes > 0) {
          sessions.push({
            inAt: openIn.punchedAt.toISOString(),
            outAt: null,
            minutes: staleMinutes
          });
          totalMinutes += staleMinutes;
        }
        openIn = null;
      }
      if (!openIn)
        openIn = punch;
    } else if (openIn) {
      const minutes = overlapMinutes(openIn.punchedAt.getTime(), punch.punchedAt.getTime());
      if (openIn.punchDate === date || punch.punchDate === date || minutes > 0) {
        sessions.push({
          inAt: openIn.punchedAt.toISOString(),
          outAt: punch.punchedAt.toISOString(),
          minutes
        });
        totalMinutes += minutes;
      }
      openIn = null;
    }
  }
  let runningSince = null;
  let missingOut = false;
  if (openIn && openIn.punchedAt.getTime() <= uptoMs) {
    runningSince = openIn.punchedAt.toISOString();
    const minutes = overlapMinutes(openIn.punchedAt.getTime(), uptoMs);
    sessions.push({
      inAt: openIn.punchedAt.toISOString(),
      outAt: null,
      minutes
    });
    totalMinutes += minutes;
    missingOut = !isToday;
  }
  const punchStatus = runningSince ? "in" : todayPunches.length > 0 ? "out" : "not_in";
  const lateBy = firstIn && todayPunches[0]?.action === "in" ? lateByMinutes(firstIn.punchedAt, person.dutyStart) : 0;
  return {
    ...person,
    punchStatus,
    firstInAt: firstIn ? firstIn.punchedAt.toISOString() : null,
    lastOutAt: lastOut ? lastOut.punchedAt.toISOString() : null,
    runningSince,
    totalMinutes,
    late: lateBy > graceMin,
    lateByMinutes: lateBy,
    missingOut,
    sessions,
    punches: todayPunches.map((p) => ({
      action: p.action,
      at: p.punchedAt.toISOString()
    }))
  };
}
var staffPersonDaySchema = object({
  staffId: number2(),
  name: string2(),
  position: string2(),
  branchCode: string2(),
  branchName: string2(),
  manual: boolean2(),
  punchStatus: _enum(["in", "out", "not_in"]),
  firstInAt: string2().nullable(),
  lastOutAt: string2().nullable(),
  runningSince: string2().nullable(),
  totalMinutes: number2(),
  late: boolean2(),
  lateByMinutes: number2(),
  missingOut: boolean2(),
  sessions: array(object({
    inAt: string2(),
    outAt: string2().nullable(),
    minutes: number2()
  })),
  punches: array(object({ action: _enum(["in", "out"]), at: string2() }))
});
function branchPersonDay(p) {
  const { dutyStart: _dutyStart, dutyEnd: _dutyEnd, ...rest } = p;
  return rest;
}
async function loadStaffPunchesAround(ctx, date, branchCode) {
  const db = ctx.db();
  const prevDate = bahrainDayKey(new Date(Date.parse(`${date}T00:00:00Z`) - BH_OFFSET_MS - 86400000));
  const rows = await db.select().from(staffPunches).where(inArray(staffPunches.punchDate, [prevDate, date])).orderBy(asc(staffPunches.punchedAt));
  return branchCode ? rows.filter((r) => r.branchCode === branchCode) : rows;
}
function punchesByPerson(rows) {
  const map = new Map;
  for (const row of rows) {
    const key = row.staffId > 0 ? `staff:${row.staffId}` : `manual:${row.branchCode}:${row.staffName.trim().toLowerCase()}`;
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  }
  return map;
}
var Actions = {
  listBranches: defineAction({
    description: "Every Lofty branch (original branches plus any new shop/branch the manager added in Shop Settings) with name, code, bill series, area, address, phone and active/closed state, plus the shop settings shown on receipts (shop name, company name, VAT ID / TRN, receipt note; VAT stays 10% included fixed). The Branch Login screen lists only active branches; manager and accounts lists include closed branches so old bills and reports stay. Read only — adding, editing, closing or deleting a branch is manager-only in Shop Settings.",
    request: object({}),
    response: object({
      branches: array(branchSchema),
      shopName: string2(),
      companyName: string2(),
      vatTrn: string2(),
      receiptNote: string2(),
      branchCount: number2(),
      activeBranchCount: number2(),
      offlineMode: boolean2()
    }),
    async handler(ctx) {
      const branches = await loadBranches(ctx);
      const shop = await loadSettings(ctx);
      return {
        branches,
        shopName: shop.shopName,
        companyName: shop.companyName,
        vatTrn: shop.vatTrn,
        receiptNote: shop.receiptNote,
        branchCount: branches.length,
        activeBranchCount: branches.filter((b) => b.active).length,
        offlineMode: await offlineModeEnabled(ctx)
      };
    }
  }),
  branchLogin: defineAction({
    description: "Logs in one Lofty branch with its Gmail or phone number plus password (either one works with the same password) and returns the branch with a session token and the branch's live Cash In shift state from the server, so Cash In done on any phone, browser or computer shows open here at once and is never asked again until Cash Out. Until the manager sets the branch's real Gmail/phone + password in the Manager dashboard Branch Passwords section, the small demo login shown on the login screen (per-branch demo Gmail/phone + demo password) opens it for checking. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: object({
      branchCode: string2().trim().min(1).max(10),
      identifier: string2().trim().min(1, "Enter your Gmail or phone number").max(120),
      password: string2().min(1, "Enter your password").max(60),
      device: string2().trim().max(80).default("")
    }),
    response: object({
      branch: branchSchema,
      token: string2(),
      pinHash: string2(),
      shiftCodes: shiftCodeBundleSchema,
      shift: shiftStatusSchema
    }),
    async handler(ctx, args) {
      const branch = await findBranch(ctx, args.branchCode);
      if (!branch.active) {
        throw new Error("This branch is closed. Login is off for this branch — the manager can open it again in Shop Settings.");
      }
      await requireLoginNotLocked(ctx, loginAttemptKey("branch", branch.code));
      const stored = await storedPasswordHash(ctx, branch);
      let loginOk = false;
      if (!stored) {
        loginOk = identifierMatches(args.identifier, demoBranchEmail(branch), demoBranchPhone(branch)) && args.password === demoPassword(branch);
      } else {
        const email = await storedSetting(ctx, `branchEmail:${branch.code}`);
        const phone = await storedSetting(ctx, `branchPhone:${branch.code}`);
        const given = await sha256(`lofty-pos:${branch.code}:${args.password}`);
        const identityOk = !email && !phone || identifierMatches(args.identifier, email, phone);
        loginOk = given === stored && identityOk;
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "branch",
          branchCode: branch.code,
          branchName: branch.name,
          identifier: args.identifier
        });
        if (lockMs > 0)
          throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      const [, token, pinHash, shiftCodes, shift] = await Promise.all([
        Promise.all([
          recordLoginSuccess(ctx, "branch", branch.code),
          logSecurityEvent(ctx, {
            kind: "login_success",
            role: "branch",
            branchCode: branch.code,
            title: `Lofty ${branch.name} Branch login`,
            detail: args.device.trim()
          })
        ]),
        createAuthSession(ctx, "branch", branch.code, args.device),
        workerPinHash(ctx, branch),
        shiftCodeBundle(ctx),
        loadShiftStatus(ctx, branch)
      ]);
      return { branch: { ...branch }, token, pinHash, shiftCodes, shift };
    }
  }),
  branchLoginStatus: defineAction({
    description: "Tells whether a branch is still on its demo login (manager has not set its real Gmail/phone + password yet), so the login screen shows the small demo login box only while the demo is active.",
    request: object({ branchCode: string2().trim().min(1).max(10) }),
    response: object({ demoActive: boolean2() }),
    async handler(ctx, args) {
      const branch = await findBranch(ctx, args.branchCode);
      return {
        demoActive: branch.active && await storedPasswordHash(ctx, branch) === null
      };
    }
  }),
  branchSession: defineAction({
    description: "Checks a saved branch session token and returns the logged-in branch, the worker PIN hash and Morning/Night Shift Code hashes so the device checks stay current for offline Daily Inventory, Cash In and punching, and the branch's live Cash In shift state from the server so a saved login reopened on any phone, browser or computer shows Cash In already done — never asked again until Cash Out.",
    request: object({ ...branchAuth }),
    response: object({
      branch: branchSchema,
      pinHash: string2(),
      shiftCodes: shiftCodeBundleSchema,
      shift: shiftStatusSchema
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const [pinHash, shiftCodes, shift] = await Promise.all([
        workerPinHash(ctx, branch),
        shiftCodeBundle(ctx),
        loadShiftStatus(ctx, branch)
      ]);
      return { branch: { ...branch }, pinHash, shiftCodes, shift };
    }
  }),
  getPrinterSettings: defineAction({
    description: "Loads the logged-in branch's receipt and printer settings (paper, copies, margins, fit, colour, quality); defaults to the Lofty counter Thermal 80mm Tax Invoice profile.",
    request: object({ ...branchAuth }),
    response: object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { settings: await loadPrinterSettings(ctx, branch) };
    }
  }),
  savePrinterSettings: defineAction({
    description: "Saves the logged-in branch's receipt and printer settings; only that branch's counter is affected. Print tools and print log stay in the branch Settings.",
    request: object({
      clientRef: clientRefField,
      ...branchAuth,
      settings: printerSettingsSchema,
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV285 = await storedClientRefResult(ctx, "savePrinterSettings", args.clientRef);
      if (doneV285)
        return doneV285;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      const db = ctx.db();
      await db.insert(settings).values({
        key: `printer:${branch.code}`,
        value: JSON.stringify(args.settings)
      }).onConflictDoUpdate({
        target: settings.key,
        set: { value: JSON.stringify(args.settings) }
      });
      ctx.invalidateQueries();
      const resultV285 = { settings: args.settings };
      await saveClientRefResult(ctx, "savePrinterSettings", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getBranchTileSettings: defineAction({
    description: "Loads the logged-in branch's home options setting: which of the 16 branch home options the Owner / Manager has hidden on that branch's home screen. The branch only reads it; the setting itself lives in Owner / Manager > Branch Settings.",
    request: object({ ...branchAuth }),
    response: object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { settings: await loadBranchTileSettings(ctx, branch) };
    }
  }),
  getManagerBranchTileSettings: defineAction({
    description: "Owner / Manager > Branch Settings: loads one chosen branch's home options setting — which of its 16 branch home options show and which stay hidden on that branch's home screen.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10)
    }),
    response: object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const branch = await findBranch(ctx, args.branchCode);
      return { settings: await loadBranchTileSettings(ctx, branch) };
    }
  }),
  saveManagerBranchTileSettings: defineAction({
    description: "Owner / Manager > Branch Settings: saves one chosen branch's home options setting (which of its 16 branch home options show or stay hidden); only that branch is affected and the setting stays saved when reopened. Pickup Dashboard starts OFF on every branch (owner order 2026-12-20: closed from the branch page and its work closed too, setting saved here) — turning it ON here brings the tile and its work back for that branch.",
    request: object({
      clientRef: clientRefField,
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      settings: branchTileSettingsSchema
    }),
    response: object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "saveManagerBranchTileSettings", args.clientRef);
      if (doneV285)
        return doneV285;
      const branch = await findBranch(ctx, args.branchCode);
      const settings2 = cleanBranchTileSettings(args.settings, true);
      const db = ctx.db();
      await db.insert(settings).values({
        key: `branchTiles:${branch.code}`,
        value: JSON.stringify(settings2)
      }).onConflictDoUpdate({
        target: settings.key,
        set: { value: JSON.stringify(settings2) }
      });
      ctx.invalidateQueries();
      const resultV285 = { settings: settings2 };
      await saveClientRefResult(ctx, "saveManagerBranchTileSettings", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getState: defineAction({
    description: "Loads categories, menu items, shop settings and the Manager-controlled punching payment methods (ON methods show on the payment screen; On Account and Other are deleted) for the punching screen.",
    request: object({}),
    response: object({
      categories: array(categorySchema),
      items: array(itemSchema),
      settings: object({
        shopName: string2(),
        companyName: string2(),
        vatTrn: string2(),
        receiptNote: string2(),
        branchName: string2(),
        vatPct: number2(),
        branchCode: string2(),
        branchAddress: string2(),
        branchPhone: string2(),
        billBase: number2()
      }),
      paymentMethods: array(paymentMethodSchema),
      dataEpoch: string2()
    }),
    async handler(ctx) {
      const db = ctx.db();
      const cats = await db.select().from(categories).orderBy(asc(categories.sort), asc(categories.id));
      const items2 = await db.select().from(items).orderBy(asc(items.categoryId), asc(items.sort), asc(items.id));
      return {
        categories: cats.map((c) => ({ id: c.id, name: c.name })),
        items: items2.map((i) => ({
          id: i.id,
          categoryId: i.categoryId,
          name: i.name,
          priceFils: i.priceFils,
          active: i.active === 1
        })),
        settings: await loadSettings(ctx),
        paymentMethods: await loadPaymentMethods(ctx),
        dataEpoch: await loadDataEpoch(ctx)
      };
    }
  }),
  seedStarter: defineAction({
    description: "Loads the original Lofty menu (149 items, exact prices) only into an empty system, once. Poori update band hai (owner order 2026-12-20): a menu that already exists is never touched again — no item moves section, no price goes back, nothing un-hides, on phone or computer, however often the POS opens or updates. Manager edits in Menu stay exactly as saved.",
    request: object({}),
    response: object({ seeded: boolean2() }),
    async handler(ctx) {
      const db = ctx.db();
      if (await storedSetting(ctx, "menuSeededOnce"))
        return { seeded: false };
      const existingItems = await db.select().from(items).limit(1);
      const existingCats = await db.select().from(categories).limit(1);
      if (existingItems.length > 0 || existingCats.length > 0) {
        await saveSetting(ctx, "menuSeededOnce", "1");
        return { seeded: false };
      }
      await saveSetting(ctx, "menuSeededOnce", "1");
      let catSort = 0;
      for (const group of STARTER) {
        const [cat] = await db.insert(categories).values({ name: group.category, sort: catSort++ }).returning();
        if (!cat)
          continue;
        if (group.items.length > 0)
          await db.insert(items).values(group.items.map(([name, priceFils], itemSort) => ({
            categoryId: cat.id,
            name,
            priceFils,
            active: 1,
            sort: itemSort
          })));
      }
      ctx.invalidateQueries();
      return { seeded: true };
    }
  }),
  createBill: defineAction({
    description: "Saves a punched order as a paid bill and returns the full bill with number, VAT and change. Payment can split across ways (splits: e.g. BD 90 Cash + BD 0.600 Card, half Card half Cash, any combination) — the parts must add up to the bill total, and each part counts under its own payment way in Cash Out and the dashboards.",
    request: object({
      ...branchAuth,
      orderType: string2().trim().min(1).max(30),
      payment: string2().trim().min(1).max(30),
      splits: array(object({
        payment: string2().trim().min(1).max(30),
        amountFils: number2().int().min(0).max(1e7)
      })).max(9).default([]),
      discountPct: number2().int().min(0).max(100),
      paidFils: number2().int().min(0).max(1e7),
      note: string2().max(200),
      clientRef: string2().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
      lines: array(object({
        itemId: number2().int().min(0).max(1e6).default(0),
        name: string2().trim().min(1).max(80),
        priceFils: number2().int().min(0).max(1e6),
        qty: number2().int().min(1).max(999)
      })).min(1).max(100)
    }),
    response: object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef);
      return { bill: await punchBill(ctx, branch, args) };
    }
  }),
  listBills: defineAction({
    description: "Branch Bills list, newest first, with their lines and the paid total. The previous day bills clear from the branch screen and its search only when BOTH conditions are met: Cash Out is done AND the morning 1:00 AM Bahrain time has come (owner correction 2026-12-17). Before either one the current bills keep showing — Cash Out at night, bills show until 1:00 AM; 1:00 AM comes with Cash Out still pending, bills show until that Cash Out, then clear at once. Bills punched after that Cash Out (new shift) show until their own Cash Out + 1:00 AM. Bills are NOT deleted — Owner/Manager and Accounts/Finance keep showing every bill. The period field is kept for older callers and does not change the branch list.",
    request: object({
      ...branchAuth,
      period: _enum(["today", "last7", "last30", "month", "all"]).default("last30"),
      limit: number2().int().positive().max(500).default(200)
    }),
    response: object({
      bills: array(billSchema),
      period: _enum(["today", "last7", "last30", "month", "all"]),
      fromDay: string2(),
      toDay: string2(),
      visibleFrom: string2(),
      totalBills: number2(),
      totalPaidBills: number2(),
      totalPaidFils: number2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const allRows = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), ne(bills.status, "open"), ne(bills.status, "cancelled"))).orderBy(desc(bills.id));
      const hiddenUntilMs = await branchBillsHiddenUntilMs(ctx, branch, allRows);
      const visibleFrom = new Date(hiddenUntilMs);
      const toDay = bahrainDayKey(new Date);
      const inPeriod = allRows.filter((r) => (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs);
      const fromDay = hiddenUntilMs > 0 ? bahrainDayKey(visibleFrom) : inPeriod.length > 0 ? bahrainDayKey(new Date(Math.min(...inPeriod.map((r) => (r.closedAt ?? r.createdAt).getTime())))) : toDay;
      const rows = inPeriod.slice(0, args.limit);
      const lines = await db.select().from(billLines);
      const byBill = new Map;
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      const paidInPeriod = inPeriod.filter((r) => r.status === "paid");
      return {
        bills: rows.map((r) => toBill(r, byBill.get(r.id) ?? [])),
        period: args.period,
        fromDay,
        toDay,
        visibleFrom: visibleFrom.toISOString(),
        totalBills: inPeriod.length,
        totalPaidBills: paidInPeriod.length,
        totalPaidFils: paidInPeriod.reduce((sum, r) => sum + r.totalFils, 0)
      };
    }
  }),
  voidBill: defineAction({
    description: "Voids a paid bill so it no longer counts in sales totals; the record stays visible with the written reason. Only the manager can void, remotely: the worker presses Void Bill, the manager enters the manager code in the separate Owner/Manager section (the branch screen only shows masked dots while the manager types), and a correct code approves the request. Voiding then needs that approved request (approvalId) and a written void reason — without either, the bill is not voided. The manager password can also be given directly (managerPassword) instead of an approval.",
    request: object({
      ...branchAuth,
      id: number2().int().min(0).default(0),
      billClientRef: string2().trim().max(80).default(""),
      managerPassword: string2().max(60).default(""),
      approvalId: number2().int().min(0).default(0),
      reason: string2().trim().min(1, "Write the void reason — reason is required.").max(200),
      reasonOption: reasonOptionField,
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const { branch, managerRestore } = await requireBranchForVoidReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.billClientRef);
      const db = ctx.db();
      if (args.id <= 0 && !args.billClientRef)
        throw new Error("This bill cannot be identified. Refresh Bills and tap Void Bill on the real bill.");
      const rows = await db.select().from(bills).where(and(args.id > 0 ? eq(bills.id, args.id) : eq(bills.clientRef, args.billClientRef), eq(bills.branchCode, branch.code))).limit(1);
      const bill = rows[0];
      if (!bill)
        throw new Error(args.id > 0 ? "Bill not found. Bill was not voided." : "This bill is still on this device — sync first, then void it.");
      if (bill.status === "void")
        return { ok: true };
      if (!managerRestore)
        await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      let reasonOption = args.reasonOption;
      if (managerRestore) {} else if (args.approvalId > 0) {
        const approval = await loadVoidApproval(ctx, args.approvalId);
        if (!approval || approval.status !== "approved" || approval.branchCode !== branch.code || approval.billId !== bill.id) {
          throw new Error("Manager approval is not ready. Bill was not voided — the manager must enter the correct code in the Manager section first.");
        }
        reasonOption = approval.reasonOption || reasonOption;
      } else if (!await checkApprovalCodeLimited(ctx, "void", branch, args.managerPassword, "Bill was not voided — only the manager can void a bill.")) {
        throw new Error("Void Bill code is required. Bill was not voided — only the manager can void a bill.");
      }
      if (bill.status !== "paid") {
        throw new Error("Only a paid bill can be voided.");
      }
      if (!isApprovalReasonOption(reasonOption)) {
        throw new Error("Select the reason first — Guest Care, Guest Request, Manager Decision or IR. Bill was not voided.");
      }
      await db.update(bills).set({
        status: "void",
        closedAt: new Date,
        voidReason: reasonOption
      }).where(and(eq(bills.id, bill.id), eq(bills.branchCode, branch.code), eq(bills.status, "paid")));
      if (args.approvalId > 0) {
        await db.update(voidApprovals).set({ status: "done", dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, args.approvalId));
      }
      await logSecurityEvent(ctx, {
        kind: "void_bill",
        role: "branch",
        branchCode: branch.code,
        title: `Bill voided — Lofty ${branch.name} Branch`,
        detail: `Bill ${bill.billNo} · BD ${(bill.totalFils / 1000).toFixed(3)} · Reason: ${reasonOption}`
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  requestVoidApproval: defineAction({
    description: "Worker pressed Void Bill on a paid bill, or Cancel on a Running (open, unpaid) order, at the branch: sends an approval request to the manager's separate Owner/Manager section. The same manager password/code is required for both. The manager enters the code there (from home too); the branch screen shows only masked dots while the manager types. Returns the request id the branch polls for dots and approval.",
    request: object({
      ...branchAuth,
      billId: number2().int().min(0).default(0),
      billClientRef: string2().trim().max(80).default(""),
      reasonOption: reasonOptionField,
      checkOnly: boolean2().default(false)
    }),
    response: object({
      id: number2(),
      status: string2(),
      dotCount: number2(),
      billId: number2(),
      reasonOption: string2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashIn(ctx, branch);
      const db = ctx.db();
      if (args.billId <= 0 && !args.billClientRef)
        throw new Error("This bill cannot be identified. Refresh Bills and tap Void Bill on the real bill.");
      const billRows = await db.select().from(bills).where(and(args.billId > 0 ? eq(bills.id, args.billId) : eq(bills.clientRef, args.billClientRef), eq(bills.branchCode, branch.code))).limit(1);
      const bill = billRows[0];
      if (!bill)
        throw new Error(args.billId > 0 ? "Bill not found." : "This bill is still on this device — sync first, then send the request.");
      if (!args.checkOnly && bill.status === "paid" && !isApprovalReasonOption(args.reasonOption)) {
        throw new Error("Select the reason first — Guest Care, Guest Request, Manager Decision or IR.");
      }
      if (bill.status !== "paid" && bill.status !== "open") {
        throw new Error(bill.status === "void" ? "This bill is already void." : "This order is already cancelled.");
      }
      const existing = await db.select().from(voidApprovals).where(and(eq(voidApprovals.branchCode, branch.code), eq(voidApprovals.billId, bill.id))).orderBy(desc(voidApprovals.id)).limit(1);
      const live = existing[0] ? await loadVoidApproval(ctx, existing[0].id) : null;
      if (live && (live.status === "pending" || live.status === "approved")) {
        if (bill.status === "paid" && args.reasonOption && args.reasonOption !== live.reasonOption) {
          await db.update(voidApprovals).set({ reasonOption: args.reasonOption, updatedAt: new Date }).where(eq(voidApprovals.id, live.id));
          ctx.invalidateQueries();
        }
        return {
          id: live.id,
          status: live.status,
          dotCount: live.dotCount,
          billId: bill.id,
          reasonOption: bill.status === "paid" ? args.reasonOption || live.reasonOption : live.reasonOption
        };
      }
      if (args.checkOnly) {
        return {
          id: 0,
          status: "none",
          dotCount: 0,
          billId: bill.id,
          reasonOption: ""
        };
      }
      const inserted = await db.insert(voidApprovals).values({
        branchCode: branch.code,
        billId: bill.id,
        reasonOption: bill.status === "paid" ? args.reasonOption : ""
      }).returning({ id: voidApprovals.id });
      ctx.invalidateQueries();
      return {
        id: inserted[0]?.id ?? 0,
        status: "pending",
        dotCount: 0,
        billId: bill.id,
        reasonOption: bill.status === "paid" ? args.reasonOption : ""
      };
    }
  }),
  requestCashOutApproval: defineAction({
    description: "Worker counted the drawer at Cash Out and the cash is SHORT or OVER against the expected cash: at the BRANCH the sheet shows the amount big and clear (SHORT/OVER by BD X, counted, expected), the worker writes the required Reason / Incident Report there (ABC keyboard below the box) and only then sends this approval request to the manager's separate Owner/Manager section — no reason, no request. Then the Waiting for manager sheet shows (Back and Done on; the worker can leave it; Logout is direct, no password), but while the approval is pending every work option stays dim and disabled — punching (Sit & Eat, Pickup Order, Car Pickup, Home Delivery, Advance Order, Punch tab), Cash In and the other home tiles/tabs — and only Cash Out (reopens the sheet) and Logout stay bright, until the manager enters the correct Cash Out code there (from home too; on manager login the pending Cash Out request opens direct in front of the manager with branch, amount and the branch's written reason read-only — no reason box or keyboard on the manager side — the branch shows only masked dots while the manager types the code, then the branch sheet opens and the worker presses Finish Cash Out — only that press saves it, with the summary bill) or the manager refuses (then the count screen returns for a recount). Reloading or logging the same branch in again while pending returns to the same locked state. An older pending request with no reason yet is completed the same way: reopening Cash Out at the branch shows the reason box and sending saves the reason on that same request. There is no Cancel Request for Cash Out. The counted / expected / difference figures are worked out on the server from the denomination count, and the approval is tied to those exact figures. An exact count (difference 0) needs no manager code and is refused here — Cash Out saves straight away with no approval screen.",
    request: object({
      ...branchAuth,
      denominations: array(denominationSchema).max(20),
      reason: string2().trim().max(1000).default(""),
      reasonOption: reasonOptionField
    }),
    response: object({
      id: number2(),
      status: string2(),
      dotCount: number2(),
      differenceFils: number2(),
      countedFils: number2(),
      expectedFils: number2(),
      reasonOption: string2(),
      reason: string2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashOutShift(ctx, branch);
      const counted = cleanDenominations(args.denominations);
      const summary = await buildCashSummary(ctx, branch, counted, "");
      if (summary.differenceFils === 0) {
        throw new Error("Cash is exact — no manager code needed. Press Cash Out.");
      }
      const db = ctx.db();
      const existing = await db.select().from(voidApprovals).where(and(eq(voidApprovals.branchCode, branch.code), eq(voidApprovals.kind, "cashout"))).orderBy(desc(voidApprovals.id)).limit(1);
      const live = existing[0] ? await loadVoidApproval(ctx, existing[0].id) : null;
      if (live && (live.status === "pending" || live.status === "approved")) {
        if (live.countedFils === summary.countedFils && live.expectedFils === summary.expectedCashFils && live.differenceFils === summary.differenceFils) {
          const nextReason = args.reason || live.managerReason;
          const nextOption = isApprovalReasonOption(args.reasonOption) ? args.reasonOption : live.reasonOption;
          if (args.reason && args.reason !== live.managerReason || nextOption !== live.reasonOption) {
            await db.update(voidApprovals).set({
              managerReason: nextReason,
              reasonOption: nextOption,
              ...live.status === "pending" && !live.managerReason.trim() ? { createdAt: new Date } : {},
              updatedAt: new Date
            }).where(eq(voidApprovals.id, live.id));
            ctx.invalidateQueries();
          }
          return {
            id: live.id,
            status: live.status,
            dotCount: live.dotCount,
            differenceFils: summary.differenceFils,
            countedFils: summary.countedFils,
            expectedFils: summary.expectedCashFils,
            reason: nextReason,
            reasonOption: nextOption
          };
        }
        await db.update(voidApprovals).set({ status: "cancelled", dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, live.id));
      }
      const reason = args.reason || (live && (live.status === "pending" || live.status === "approved" || live.status === "expired") ? live.managerReason : "");
      if (!reason.trim()) {
        throw new Error("Write the Reason / Incident Report first at the branch — it is required before sending Cash Out to the manager.");
      }
      const reasonOption = isApprovalReasonOption(args.reasonOption) ? args.reasonOption : live && (live.status === "pending" || live.status === "approved" || live.status === "expired") ? live.reasonOption : "";
      if (!isApprovalReasonOption(reasonOption)) {
        throw new Error("Select the reason first — Guest Care, Guest Request, Manager Decision or IR.");
      }
      const inserted = await db.insert(voidApprovals).values({
        branchCode: branch.code,
        billId: 0,
        kind: "cashout",
        differenceFils: summary.differenceFils,
        countedFils: summary.countedFils,
        expectedFils: summary.expectedCashFils,
        managerReason: reason,
        reasonOption
      }).returning({ id: voidApprovals.id });
      ctx.invalidateQueries();
      return {
        id: inserted[0]?.id ?? 0,
        status: "pending",
        dotCount: 0,
        differenceFils: summary.differenceFils,
        countedFils: summary.countedFils,
        expectedFils: summary.expectedCashFils,
        reason,
        reasonOption
      };
    }
  }),
  getVoidApproval: defineAction({
    description: "Branch screen polls its manager approval request (Void Bill, Running Order Cancel, or Cash Out short/over): status (pending/approved/rejected/cancelled/expired/done) and dotCount — how many masked dots to show while the manager types the code in the Manager section. The code itself is never returned. For Cash Out it also returns the branch's written Reason / Incident Report saved on the request (empty on an older request the branch has not completed yet, so the branch sheet shows the reason box there) and the counted / expected / difference figures.",
    request: object({
      ...branchAuth,
      id: number2().int().positive()
    }),
    response: object({
      status: string2(),
      dotCount: number2(),
      billId: number2(),
      reason: string2(),
      reasonOption: string2(),
      countedFils: number2(),
      expectedFils: number2(),
      differenceFils: number2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const row = await loadVoidApproval(ctx, args.id);
      if (!row || row.branchCode !== branch.code) {
        throw new Error("Void approval request not found.");
      }
      return {
        status: row.status,
        dotCount: row.dotCount,
        billId: row.billId,
        reason: row.kind === "cashout" ? row.managerReason : "",
        reasonOption: row.reasonOption,
        countedFils: row.kind === "cashout" ? row.countedFils : 0,
        expectedFils: row.kind === "cashout" ? row.expectedFils : 0,
        differenceFils: row.kind === "cashout" ? row.differenceFils : 0
      };
    }
  }),
  cancelVoidApproval: defineAction({
    description: "Worker pressed Cancel Request on the Void Bill / Running Order Cancel waiting sheet: cancels that pending manager approval request so it leaves the manager's Manager section. A Cash Out short/over request can never be cancelled from the branch (its waiting sheet has Back and Done, which only close the sheet to Home with work options dim and disabled; only Cash Out and Logout stay bright) — only the manager entering the correct code, or refusing it, ends that pending state.",
    request: object({
      ...branchAuth,
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const rows = await db.select().from(voidApprovals).where(eq(voidApprovals.id, args.id)).limit(1);
      if (rows[0]?.kind === "cashout") {
        throw new Error("Cash Out short/over cannot be cancelled from the branch. The screen stays waiting until the manager enters the correct code or refuses it in the Manager section.");
      }
      await db.update(voidApprovals).set({ status: "cancelled", dotCount: 0, updatedAt: new Date }).where(and(eq(voidApprovals.id, args.id), eq(voidApprovals.branchCode, branch.code), eq(voidApprovals.status, "pending")));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  listVoidApprovals: defineAction({
    description: "Owner/Manager section: live approval requests from branches waiting for the manager code — Cash Out short/over requests first (counted cash SHORT or OVER against the expected cash, with counted / expected / difference figures; on manager login a pending Cash Out request opens direct in front of the manager, showing branch, amount and the branch worker's written Reason / Incident Report read-only (no reason box or keyboard on the manager side), and the manager only enters the Cash Out code to approve or refuse), then Void Bill requests (paid bills) and Running Order Cancel requests (open, unpaid orders), with branch and amount. The manager enters the same manager code here (from home too) to approve any of them.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      requests: array(object({
        id: number2(),
        kind: string2(),
        branchCode: string2(),
        branchName: string2(),
        billId: number2(),
        billNo: number2(),
        orderType: string2(),
        payment: string2(),
        totalFils: number2(),
        differenceFils: number2(),
        countedFils: number2(),
        expectedFils: number2(),
        reason: string2(),
        reasonOption: string2(),
        status: string2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(voidApprovals).where(eq(voidApprovals.status, "pending")).orderBy(desc(voidApprovals.id)).limit(20);
      const requests = [];
      for (const r of rows) {
        const live = await loadVoidApproval(ctx, r.id);
        if (!live || live.status !== "pending")
          continue;
        const branchName = branchNameOf(r.branchCode, await loadBranches(ctx));
        if (r.kind === "logout")
          continue;
        if (r.kind === "cashout") {
          requests.push({
            id: r.id,
            kind: "cashout",
            branchCode: r.branchCode,
            branchName,
            billId: 0,
            billNo: 0,
            orderType: "Cash Out",
            payment: "",
            totalFils: Math.abs(r.differenceFils),
            differenceFils: r.differenceFils,
            countedFils: r.countedFils,
            expectedFils: r.expectedFils,
            reason: r.managerReason,
            reasonOption: r.reasonOption,
            status: live.status,
            createdAt: r.createdAt.toISOString()
          });
          continue;
        }
        const billRows = await db.select().from(bills).where(eq(bills.id, r.billId)).limit(1);
        const bill = billRows[0];
        if (!bill || bill.status !== "paid" && bill.status !== "open")
          continue;
        requests.push({
          id: r.id,
          kind: bill.status === "open" ? "cancel" : "void",
          branchCode: r.branchCode,
          branchName,
          billId: r.billId,
          billNo: bill.billNo,
          orderType: bill.orderType,
          payment: bill.payment,
          totalFils: bill.totalFils,
          differenceFils: 0,
          countedFils: 0,
          expectedFils: 0,
          reason: "",
          reasonOption: r.reasonOption,
          status: live.status,
          createdAt: r.createdAt.toISOString()
        });
      }
      requests.sort((a, b) => {
        const rank = (r) => r.kind === "cashout" ? 0 : 1;
        return rank(a) - rank(b) || b.id - a.id;
      });
      return { requests };
    }
  }),
  listManagerNotifications: defineAction({
    description: "Notifications bell with badge count in Owner/Manager, Finance/Accounts and Store Keeper (never a branch): each section gets its own related notifications — Manager: Cash Out short/over waiting, Cash Out short/over manager-approved waiting for the branch Finish Cash Out press (the notification stays after manager approval, owner order 2026-12-21 — it never disappears; on Finish the saved Cash Out bill notification replaces it), Void Bill / Cancel Order waiting for the manager code, Daily Inventory sent, Daily Inventory edited, Received Inventory, low stock, Purchase Required, refunds still to pay, supplier balance due, void/cancelled bills today, running orders, waste, expenses, staff check-in not marked, and Daily/Weekly backup notification when the full day/week data is collected; Accounts: finance notifications including the Daily/Weekly backup-complete notification (backup controls stay manager-only); Store Keeper: store notifications only (Daily Inventory sent, Daily Inventory edited, Received Inventory, stock sent waiting, low stock, Purchase Required, waste). Each notification names the section it opens on tap. Download is in the list; clearing asks the Clear Notifications password only when that password is switched ON in Notification Settings (default OFF, owner order 2026-12-20; password set in Owner/Manager My Account, manager password until a separate one is set).",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      role: _enum(["manager", "accounts", "store"]),
      clearPasswordOn: boolean2(),
      total: number2(),
      urgentCount: number2(),
      generatedAt: string2(),
      notifications: array(object({
        id: string2(),
        kind: string2(),
        priority: _enum(["urgent", "warning", "info"]),
        title: string2(),
        detail: string2(),
        branchCode: string2(),
        branchName: string2(),
        target: string2(),
        amountFils: number2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      const role = await notificationRoleOf(ctx, args.token);
      if (!role)
        throw new Error("Login has expired. Log in again.");
      const cleared = await clearedNotificationIds(ctx, role);
      const notifications = (await buildNotifications(ctx, role)).filter((n) => !cleared.has(n.id));
      return {
        role,
        clearPasswordOn: await clearNotificationsPasswordOn(ctx),
        total: notifications.length,
        urgentCount: notifications.filter((n) => n.priority === "urgent").length,
        generatedAt: new Date().toISOString(),
        notifications
      };
    }
  }),
  clearManagerNotifications: defineAction({
    description: "Clears the current notifications list for the caller's section (Owner/Manager, Finance/Accounts or Store Keeper) after download. The Clear Notifications password is asked only when it is switched ON in Notification Settings (default OFF — owner order 2026-12-20, password box removed); when ON, the password set in Owner/Manager My Account, Clear Notifications Password is required (manager password until a separate one is set) and a wrong password clears nothing. Only that section's current notifications clear; new ones still arrive. Branch logins cannot clear notifications.",
    request: object({
      token: string2().trim().min(1).max(200),
      managerPassword: string2().trim().max(60).optional().default("")
    }),
    response: object({
      ok: boolean2(),
      role: _enum(["manager", "accounts", "store"]),
      clearedCount: number2()
    }),
    async handler(ctx, args) {
      const role = await notificationRoleOf(ctx, args.token);
      if (!role)
        throw new Error("Login has expired. Log in again.");
      if (await clearNotificationsPasswordOn(ctx) && !await checkClearNotificationsPassword(ctx, args.managerPassword)) {
        await logSecurityEvent(ctx, {
          kind: "clear_notifications_failed",
          role,
          title: "Clear Notifications refused — wrong password",
          detail: `${SECURITY_ROLE_LABELS[role]} section. Nothing was cleared.`
        });
        throw new Error("Clear Notifications password is wrong — notifications were not cleared.");
      }
      const current = await buildNotifications(ctx, role);
      const cleared = await clearedNotificationIds(ctx, role);
      for (const n of current)
        cleared.add(n.id);
      await saveSetting(ctx, `notificationsCleared:${role}`, JSON.stringify([...cleared].slice(-5000)));
      await logSecurityEvent(ctx, {
        kind: "clear_notifications",
        role,
        title: "Notifications cleared",
        detail: `${SECURITY_ROLE_LABELS[role]} section · ${current.length} notification${current.length === 1 ? "" : "s"} cleared.`
      });
      return { ok: true, role, clearedCount: current.length };
    }
  }),
  setClearNotificationsPasswordOn: defineAction({
    description: "Owner/Manager only: switches the Clear Notifications password ON or OFF from Notification Settings (the gear on the Notifications page). OFF (the default) clears notifications without a password; ON makes Clear Notifications ask the Clear Notifications password set in My Account. Accounts and Store Keeper see the state but cannot change it.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      on: boolean2()
    }),
    response: object({ ok: boolean2(), clearPasswordOn: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "setClearNotificationsPasswordOn", args.clientRef);
      if (doneV285)
        return doneV285;
      await saveSetting(ctx, "clearNotificationsPasswordOn", args.on ? "1" : "0");
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `Clear Notifications password switched ${args.on ? "ON" : "OFF"}`,
        detail: args.on ? "Clear Notifications now asks the password." : "Clear Notifications now clears without a password."
      });
      const resultV285 = { ok: true, clearPasswordOn: args.on };
      await saveClientRefResult(ctx, "setClearNotificationsPasswordOn", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  updateVoidApprovalDots: defineAction({
    description: "While the manager types the code in the Manager section, sends only how many characters are typed, so the branch screen shows the code being written live as masked dots. The code characters themselves are never sent or stored here.",
    request: object({
      token: string2().trim().min(1).max(200),
      id: number2().int().positive(),
      dotCount: number2().int().min(0).max(60)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      await db.update(voidApprovals).set({ dotCount: args.dotCount, updatedAt: new Date }).where(and(eq(voidApprovals.id, args.id), eq(voidApprovals.status, "pending")));
      return { ok: true };
    }
  }),
  approveVoidApproval: defineAction({
    description: "Manager entered the code in the Owner/Manager section for a branch approval request (Void Bill, Running Order Cancel, or Cash Out short/over). Each action has its own code, chosen by the manager in My Account: once chosen, only that action's code approves it; until then the manager password (demo password lofty-manager until the real one is created) or the manager code (shown only in My Account) approves. A correct code opens the branch reason options or lets the short/over Cash Out save. Cash Out short/over can only be approved when the branch worker's written Reason / Incident Report is already on the request (written at the branch before sending; the manager side has no reason box or keyboard) — an older request without it is refused here until the branch completes it, and the reason then saves on the Cash Out record for the Manager dashboard detail, never on the branch receipt. A wrong code keeps the request waiting, clears the dots on the branch screen, and counts toward the approval-code lockout: 5 wrong codes lock that code for that branch for 15 minutes.",
    request: object({
      token: string2().trim().min(1).max(200),
      id: number2().int().positive(),
      code: string2().min(1, "Enter the manager code").max(60)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const row = await loadVoidApproval(ctx, args.id);
      if (!row || row.status !== "pending" || row.kind === "logout") {
        throw new Error("This request is no longer waiting. The worker must press Void Bill / Cancel / Cash Out again.");
      }
      const db = ctx.db();
      if (row.kind === "cashout" && !row.managerReason.trim()) {
        throw new Error("The branch has not written the Reason / Incident Report yet — the worker must write it at the branch Cash Out screen first. Cash Out was not approved.");
      }
      const isOfflineReview = row.kind === "cashout" && row.managerReason.startsWith("OFFLINE CASH OUT — MANAGER REVIEW:");
      if (row.kind === "cashout" && !isOfflineReview && !isApprovalReasonOption(row.reasonOption)) {
        throw new Error("The branch has not selected the reason yet — Guest Care, Guest Request, Manager Decision or IR must be selected at the branch Cash Out screen first. Cash Out was not approved.");
      }
      let kind = "cashout";
      if (row.kind === "bill") {
        const billRows = await db.select().from(bills).where(eq(bills.id, row.billId)).limit(1);
        kind = billRows[0]?.status === "open" ? "cancel" : "void";
      }
      await requireApprovalNotLocked(ctx, kind, row.branchCode, APPROVAL_KIND_LABELS[kind]);
      const correct = await checkApprovalCode(ctx, kind, args.code);
      if (!correct) {
        await db.update(voidApprovals).set({ dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, args.id));
        const branches = await loadBranches(ctx);
        const { lockMs, triesLeft } = await recordApprovalFailure(ctx, {
          kind,
          branchCode: row.branchCode,
          branchName: branchNameOf(row.branchCode, branches),
          label: APPROVAL_KIND_LABELS[kind]
        });
        if (lockMs > 0)
          throw new Error(approvalLockedMessage(APPROVAL_KIND_LABELS[kind], lockMs));
        throw new Error(`${APPROVAL_KIND_LABELS[kind]} code is wrong. Not approved — enter the correct ${APPROVAL_KIND_LABELS[kind]} code (chosen in My Account, or the manager password / manager code if no separate code is set). ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left before the code locks for ${APPROVAL_LOCK_MINUTES} minutes.`);
      }
      await clearApprovalFailures(ctx, kind, row.branchCode);
      const approvedRows = await db.update(voidApprovals).set({
        status: isOfflineReview ? "done" : "approved",
        dotCount: 0,
        updatedAt: new Date
      }).where(and(eq(voidApprovals.id, args.id), eq(voidApprovals.status, "pending"))).returning({ id: voidApprovals.id });
      if (approvedRows.length === 0) {
        throw new Error("This request is no longer waiting. The worker must press Void Bill / Cancel / Cash Out again.");
      }
      await logSecurityEvent(ctx, {
        kind: "approval_approved",
        role: "manager",
        branchCode: row.branchCode,
        title: `${APPROVAL_KIND_LABELS[kind]} approved`,
        detail: `Lofty ${branchNameOf(row.branchCode, await loadBranches(ctx))} Branch${row.reasonOption ? ` · Reason: ${row.reasonOption}` : ""}${isOfflineReview ? " · Offline Cash Out review" : ""}`
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  rejectVoidApproval: defineAction({
    description: "Manager refused a branch approval request (Void Bill, Running Order Cancel, or Cash Out short/over) from the Owner/Manager section: the branch screen shows the refusal and the bill stays paid / the order stays open / the Cash Out does not save.",
    request: object({
      token: string2().trim().min(1).max(200),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const row = await loadVoidApproval(ctx, args.id);
      await db.update(voidApprovals).set({ status: "rejected", dotCount: 0, updatedAt: new Date }).where(and(eq(voidApprovals.id, args.id), eq(voidApprovals.status, "pending")));
      if (row && row.status === "pending") {
        const label = row.kind === "cashout" ? "Cash Out (Short / Over)" : "Void Bill / Running Order Cancel";
        await logSecurityEvent(ctx, {
          kind: "approval_rejected",
          role: "manager",
          branchCode: row.branchCode,
          title: `${label} refused`,
          detail: `Lofty ${branchNameOf(row.branchCode, await loadBranches(ctx))} Branch`
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  getDashboard: defineAction({
    description: "Branch Sales Report with a date filter — Today, Last 7 Days, Last 30 Days or This Month (Bahrain time, void bills excluded): period sales, bills, VAT 10% (TRN 200000000000001), payment split, top items and a day-by-day list for the whole period, plus today's figures, yesterday's sales and the not-yet-cashed-out shift's sales. Sale data stays for the full month and beyond — the date changing only moves it from Today into Last 7 / Last 30 Days, it never disappears, Cash Out or no Cash Out (owner rule 2026-12-17).",
    request: object({
      ...branchAuth,
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      periodSalesFils: number2(),
      periodBills: number2(),
      periodVatFils: number2(),
      periodAvgBillFils: number2(),
      periodPayments: array(object({
        payment: string2(),
        totalFils: number2(),
        count: number2()
      })),
      periodTopItems: array(object({ name: string2(), qty: number2(), totalFils: number2() })),
      daily: array(object({
        day: string2(),
        totalFils: number2(),
        vatFils: number2(),
        count: number2()
      })),
      todaySalesFils: number2(),
      todayBills: number2(),
      todayMorningOrders: number2(),
      todayNightOrders: number2(),
      todayVatFils: number2(),
      yesterdaySalesFils: number2(),
      yesterdayBills: number2(),
      weekVatFils: number2(),
      vatPct: number2(),
      vatTrn: string2(),
      avgBillFils: number2(),
      payments: array(object({
        payment: string2(),
        totalFils: number2(),
        count: number2()
      })),
      topItems: array(object({ name: string2(), qty: number2(), totalFils: number2() })),
      last7: array(object({
        day: string2(),
        totalFils: number2(),
        vatFils: number2(),
        count: number2()
      })),
      shiftPending: boolean2(),
      shiftSalesFils: number2(),
      shiftBills: number2(),
      shiftMorningOrders: number2(),
      shiftNightOrders: number2(),
      shiftFrom: string2().nullable()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const rows = await db.select().from(bills).where(eq(bills.branchCode, branch.code)).orderBy(asc(bills.id));
      const paid = rows.filter((r) => r.status === "paid");
      const dayOf = (r) => bahrainDayKey(r.closedAt ?? r.createdAt);
      const todayKey = bahrainDayKey(new Date);
      const yesterdayKey = bahrainDayKey(bahrainDayStart(1));
      const today = paid.filter((r) => dayOf(r) === todayKey);
      const yesterday = paid.filter((r) => dayOf(r) === yesterdayKey);
      const inPeriod = paid.filter((r) => {
        const key = dayOf(r);
        return key >= fromDay && key <= toDay;
      });
      const todaySalesFils = today.reduce((s, r) => s + r.totalFils, 0);
      const periodSalesFils = inPeriod.reduce((s, r) => s + r.totalFils, 0);
      const splitOf = (list) => {
        const map = new Map;
        for (const r of list) {
          for (const part of billSplits(r)) {
            const cur = map.get(part.payment) ?? { totalFils: 0, count: 0 };
            cur.totalFils += part.amountFils;
            cur.count += 1;
            map.set(part.payment, cur);
          }
        }
        return [...map.entries()].map(([payment, v]) => ({ payment, ...v })).sort((a, b) => b.totalFils - a.totalFils);
      };
      const lines = await db.select().from(billLines);
      const topOf = (list) => {
        const ids = new Set(list.map((r) => r.id));
        const map = new Map;
        for (const l of lines) {
          if (!ids.has(l.billId))
            continue;
          const cur = map.get(l.name) ?? { qty: 0, totalFils: 0 };
          cur.qty += l.qty;
          cur.totalFils += l.priceFils * l.qty;
          map.set(l.name, cur);
        }
        return [...map.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.qty - a.qty).slice(0, 8);
      };
      const dayRow = (key) => {
        const dayRows = paid.filter((r) => dayOf(r) === key);
        return {
          day: key,
          totalFils: dayRows.reduce((s, r) => s + r.totalFils, 0),
          vatFils: dayRows.reduce((s, r) => s + r.vatFils, 0),
          count: dayRows.length
        };
      };
      const last7 = [];
      for (let i = 6;i >= 0; i--) {
        last7.push(dayRow(bahrainDayKey(bahrainDayStart(i))));
      }
      const daily = [];
      {
        const start = new Date(`${fromDay}T00:00:00Z`).getTime();
        const end = new Date(`${toDay}T00:00:00Z`).getTime();
        for (let t = end;t >= start; t -= 24 * 60 * 60 * 1000) {
          daily.push(dayRow(new Date(t).toISOString().slice(0, 10)));
        }
      }
      const shift = await loadShiftStatus(ctx, branch);
      const countShift = (list, which) => list.filter((r) => paidBillSalesShift(r) === which).length;
      let shiftSegment = today;
      if (shift.shiftPending) {
        const lastOutRows = await db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1);
        const sinceMs = lastOutRows[0]?.createdAt.getTime() ?? 0;
        shiftSegment = paid.filter((r) => (r.closedAt ?? r.createdAt).getTime() > sinceMs);
      }
      return {
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils,
        periodBills: inPeriod.length,
        periodVatFils: inPeriod.reduce((s, r) => s + r.vatFils, 0),
        periodAvgBillFils: inPeriod.length ? Math.round(periodSalesFils / inPeriod.length) : 0,
        periodPayments: splitOf(inPeriod),
        periodTopItems: topOf(inPeriod),
        daily,
        todaySalesFils,
        todayBills: today.length,
        todayMorningOrders: countShift(today, "morning"),
        todayNightOrders: countShift(today, "night"),
        todayVatFils: today.reduce((s, r) => s + r.vatFils, 0),
        yesterdaySalesFils: yesterday.reduce((s, r) => s + r.totalFils, 0),
        yesterdayBills: yesterday.length,
        weekVatFils: last7.reduce((s, d) => s + d.vatFils, 0),
        vatPct: VAT_PCT,
        vatTrn: (await loadSettings(ctx)).vatTrn,
        avgBillFils: today.length ? Math.round(todaySalesFils / today.length) : 0,
        payments: splitOf(today),
        topItems: topOf(today),
        last7,
        shiftPending: shift.shiftPending,
        shiftSalesFils: shift.shiftSalesFils,
        shiftBills: shift.shiftBills,
        shiftMorningOrders: countShift(shiftSegment, "morning"),
        shiftNightOrders: countShift(shiftSegment, "night"),
        shiftFrom: shift.shiftPending ? shift.lastCashInAt : null
      };
    }
  }),
  saveOpenOrder: defineAction({
    description: "Saves the punched but unpaid order as a Running (open) order for the logged-in branch, so leaving the Punch screen never loses it; it is not a paid bill yet.",
    request: object({
      ...branchAuth,
      orderType: string2().trim().min(1).max(30),
      discountPct: number2().int().min(0).max(100),
      note: string2().max(200),
      clientRef: string2().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
      lines: array(object({
        itemId: number2().int().min(0).max(1e6).default(0),
        name: string2().trim().min(1).max(80),
        priceFils: number2().int().min(0).max(1e6),
        qty: number2().int().min(1).max(999)
      })).min(1).max(100)
    }),
    response: object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef);
      const db = ctx.db();
      if (args.clientRef) {
        const existing = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), eq(bills.clientRef, args.clientRef))).limit(1);
        if (existing[0])
          return { bill: await billWithLines(ctx, existing[0].id) };
      }
      const gateOpen = await cashEntryGate(ctx, branch, args.clientCreatedAt, args.clientRef);
      const settings2 = await loadSettings(ctx);
      const subtotalFils = args.lines.reduce((sum, l) => sum + l.priceFils * l.qty, 0);
      const discountFils = Math.round(subtotalFils * args.discountPct / 100);
      const totalFils = subtotalFils - discountFils;
      const vatFils = settings2.vatPct > 0 ? totalFils - Math.round(totalFils / (1 + settings2.vatPct / 100)) : 0;
      const [bill] = await db.insert(bills).values({
        branchCode: branch.code,
        billNo: 0,
        orderType: args.orderType,
        payment: "Unpaid",
        subtotalFils,
        discountPct: args.discountPct,
        discountFils,
        totalFils,
        paidFils: 0,
        changeFils: 0,
        vatFils,
        note: args.note,
        status: "open",
        clientRef: args.clientRef,
        createdAt: clientDate(args.clientCreatedAt)
      }).returning();
      if (!bill)
        throw new Error("Order could not be saved. Try again.");
      for (const line of args.lines) {
        await db.insert(billLines).values({
          billId: bill.id,
          itemId: line.itemId,
          name: line.name,
          priceFils: line.priceFils,
          qty: line.qty
        });
      }
      if (!gateOpen)
        await logOfflineEntryReview(ctx, branch, `Offline running order synced — Lofty ${branch.name} Branch`, `${args.orderType} · BD ${(totalFils / 1000).toFixed(3)} · Saved on the device while internet was off; the shift was closed on the server when it synced, so the order was saved for manager review instead of being lost.`);
      ctx.invalidateQueries();
      return { bill: await billWithLines(ctx, bill.id) };
    }
  }),
  listOpenOrders: defineAction({
    description: "Lists the logged-in branch's Running (open, unpaid) orders, newest first, with their lines.",
    request: object({ ...branchAuth }),
    response: object({ orders: array(billSchema) }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const rows = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), eq(bills.status, "open"))).orderBy(desc(bills.id)).limit(500);
      const lines = await db.select().from(billLines);
      const byBill = new Map;
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return { orders: rows.map((r) => toBill(r, byBill.get(r.id) ?? [])) };
    }
  }),
  listPickupOrders: defineAction({
    description: "Pickup Dashboard for the logged-in branch (owner order 2026-12-19; turned OFF on every branch home screen and its work closed too by owner order 2026-12-20 — it only opens again when Owner/Manager turns Pickup Dashboard ON for that branch in Branch Settings, where its setting stays saved; while off this refuses): every paid Pickup Order and Car Pickup bill of this branch with its bill number, items, amount, payment method and time, and where it stands at the counter — waiting, ready or picked_up. A Pickup bill appears here the moment it is punched and paid; Running (unpaid) orders join only after they settle, and Sit & Eat / Home Delivery / void bills never appear. Orders clear from this branch screen under the same rule as Branch Bills: only after Cash Out is done AND the morning 1:00 AM Bahrain time has come — an order still waiting or ready never clears, so nothing waiting for a customer can disappear. Nothing is deleted; the bills stay in history and reports.",
    request: object({ ...branchAuth }),
    response: object({
      orders: array(pickupOrderSchema),
      waitingCount: number2(),
      readyCount: number2(),
      pickedUpCount: number2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requirePickupDashboardOn(ctx, branch);
      const db = ctx.db();
      const allRows = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), ne(bills.status, "open"), ne(bills.status, "cancelled"))).orderBy(desc(bills.id));
      const hiddenUntilMs = await branchBillsHiddenUntilMs(ctx, branch, allRows);
      const rows = allRows.filter((r) => r.status === "paid" && PICKUP_ORDER_TYPES.includes(r.orderType) && (r.pickupStatus !== "picked_up" || (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs)).slice(0, 200);
      const lines = await db.select().from(billLines);
      const byBill = new Map;
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      const orders = rows.map((r) => toPickupOrder(r, byBill.get(r.id) ?? []));
      const allPickup = allRows.filter((r) => r.status === "paid" && PICKUP_ORDER_TYPES.includes(r.orderType) && (r.pickupStatus !== "picked_up" || (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs));
      return {
        orders,
        waitingCount: allPickup.filter((r) => r.pickupStatus !== "ready" && r.pickupStatus !== "picked_up").length,
        readyCount: allPickup.filter((r) => r.pickupStatus === "ready").length,
        pickedUpCount: allPickup.filter((r) => r.pickupStatus === "picked_up").length
      };
    }
  }),
  setPickupStatus: defineAction({
    description: "Pickup Dashboard step for the logged-in branch (refused while Pickup Dashboard is turned off for the branch in Owner/Manager > Branch Settings — owner order 2026-12-20, its work is closed too, setting stays saved there): marks one paid Pickup / Car Pickup bill Ready (the order is made and waiting at the counter) or Picked Up (the customer took it). Picked Up can be marked straight from Waiting when the customer is already there. The step and its time save on the bill itself, so every screen and a later login see the same state. Only this branch's own paid pickup bills can be marked — another branch's bill, a Sit & Eat / Home Delivery bill, an unpaid Running order or a void bill is refused, and marking the same step twice keeps the first time.",
    request: object({
      clientRef: clientRefField,
      ...branchAuth,
      id: number2().int().min(1),
      status: _enum(["ready", "picked_up"])
    }),
    response: object({
      ok: literal(true),
      id: number2(),
      pickupStatus: _enum(["waiting", "ready", "picked_up"])
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV285 = await storedClientRefResult(ctx, "setPickupStatus", args.clientRef);
      if (doneV285)
        return doneV285;
      await requirePickupDashboardOn(ctx, branch);
      const db = ctx.db();
      const rows = await db.select().from(bills).where(and(eq(bills.id, args.id), eq(bills.branchCode, branch.code))).limit(1);
      const bill = rows[0];
      if (!bill || bill.status !== "paid" || !PICKUP_ORDER_TYPES.includes(bill.orderType)) {
        throw new Error("This order is not a paid pickup order of this branch. Refresh the Pickup Dashboard.");
      }
      const now = new Date;
      if (args.status === "ready" && bill.pickupStatus === "") {
        await db.update(bills).set({ pickupStatus: "ready", pickupReadyAt: now }).where(eq(bills.id, bill.id));
        ctx.invalidateQueries();
        const resultV285 = { ok: true, id: bill.id, pickupStatus: "ready" };
        await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
        return resultV285;
      }
      if (args.status === "picked_up" && bill.pickupStatus !== "picked_up") {
        await db.update(bills).set({
          pickupStatus: "picked_up",
          pickupReadyAt: bill.pickupReadyAt ?? now,
          pickupDoneAt: now
        }).where(eq(bills.id, bill.id));
        ctx.invalidateQueries();
        const resultV285 = { ok: true, id: bill.id, pickupStatus: "picked_up" };
        await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
        return resultV285;
      }
      const resultV285 = {
        ok: true,
        id: bill.id,
        pickupStatus: bill.pickupStatus === "ready" || bill.pickupStatus === "picked_up" ? bill.pickupStatus : "waiting"
      };
      await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  settleOpenOrder: defineAction({
    description: "Settles a Running (open) order from the Running Orders screen: records the payment (which can split across ways, e.g. part Cash part Card, parts adding up to the total), gives it the next bill number in the branch series and returns the paid bill.",
    request: object({
      ...branchAuth,
      id: number2().int().min(0),
      payment: string2().trim().min(1).max(30),
      splits: array(object({
        payment: string2().trim().min(1).max(30),
        amountFils: number2().int().min(0).max(1e7)
      })).max(9).default([]),
      paidFils: number2().int().min(0).max(1e7),
      clientRef: string2().trim().max(80).default(""),
      orderClientRef: string2().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef || args.orderClientRef);
      const db = ctx.db();
      if (args.clientRef) {
        const existing = await db.select().from(bills).where(and(eq(bills.branchCode, branch.code), eq(bills.clientRef, args.clientRef), eq(bills.status, "paid"))).limit(1);
        if (existing[0]) {
          await snapshotIngredientUsage(ctx, existing[0].id, branch.code);
          return { bill: await billWithLines(ctx, existing[0].id) };
        }
      }
      const gateOpen = await cashEntryGate(ctx, branch, args.clientCreatedAt, args.clientRef || args.orderClientRef);
      if (args.id <= 0 && !args.orderClientRef)
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      const rows = await db.select().from(bills).where(and(args.id > 0 ? eq(bills.id, args.id) : eq(bills.clientRef, args.orderClientRef), eq(bills.branchCode, branch.code), eq(bills.status, "open"))).limit(1);
      const order = rows[0];
      if (!order) {
        const doneRows = await db.select().from(bills).where(and(args.id > 0 ? eq(bills.id, args.id) : eq(bills.clientRef, args.orderClientRef), eq(bills.branchCode, branch.code), eq(bills.status, "paid"))).limit(1);
        if (doneRows[0]) {
          await snapshotIngredientUsage(ctx, doneRows[0].id, branch.code);
          return { bill: await billWithLines(ctx, doneRows[0].id) };
        }
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      }
      const resolved = resolvePayment(args.payment, args.paidFils, args.splits, order.totalFils);
      const settledAt = clientDate(args.clientCreatedAt);
      const settledRows = await db.update(bills).set({
        status: "paid",
        payment: resolved.label,
        paymentSplits: order.totalFils > 0 ? JSON.stringify(resolved.splits) : "",
        paidFils: resolved.paidFils,
        changeFils: resolved.changeFils,
        billNo: sql`(SELECT COALESCE(MAX(bill_no), ${branch.billBase - 1}) + 1 FROM bills WHERE branch_code = ${branch.code} AND bill_no >= ${branch.billBase} AND bill_no < ${branch.billBase + 1e5})`,
        clientRef: args.clientRef || order.clientRef,
        shift: salesShiftOfDate(settledAt),
        closedAt: settledAt
      }).where(and(eq(bills.id, order.id), eq(bills.branchCode, branch.code), eq(bills.status, "open"))).returning({ id: bills.id });
      if (settledRows.length === 0) {
        await snapshotIngredientUsage(ctx, order.id, branch.code);
        return { bill: await billWithLines(ctx, order.id) };
      }
      await snapshotIngredientUsage(ctx, order.id, branch.code);
      if (!gateOpen)
        await logOfflineEntryReview(ctx, branch, `Offline bill synced — Lofty ${branch.name} Branch`, `${order.orderType} · BD ${(order.totalFils / 1000).toFixed(3)} · Settled on the device while internet was off; the shift was closed on the server when it synced, so the sale was saved for manager review instead of being lost.`);
      ctx.invalidateQueries();
      return { bill: await billWithLines(ctx, order.id) };
    }
  }),
  cancelOpenOrder: defineAction({
    description: "Cancels a Running (open, unpaid) order — the same manager approval as Void Bill is required: the worker presses Cancel, the manager enters the manager code in the separate Owner/Manager section (the branch screen only shows masked dots while the manager types), and cancelling then needs that approved request (approvalId) and a written cancel reason — without either, the order is not cancelled. The manager password can also be given directly (managerPassword) instead of an approval. The order leaves Running Orders and is kept as a cancelled order with its reason. Settled bills are never touched.",
    request: object({
      ...branchAuth,
      id: number2().int().min(0).default(0),
      orderClientRef: string2().trim().max(80).default(""),
      billClientRef: string2().trim().max(80).default(""),
      managerPassword: string2().max(60).default(""),
      approvalId: number2().int().min(0).default(0),
      reason: string2().trim().min(1, "Write the cancel reason — reason is required.").max(200),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const { branch, managerRestore } = await requireBranchForVoidReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.orderClientRef || args.billClientRef);
      const db = ctx.db();
      const orderRef = args.orderClientRef || args.billClientRef;
      if (args.id <= 0 && !orderRef)
        throw new Error("This order cannot be identified. Refresh Running Orders and tap Cancel on the real order.");
      const anyRows = await db.select().from(bills).where(and(args.id > 0 ? eq(bills.id, args.id) : eq(bills.clientRef, orderRef), eq(bills.branchCode, branch.code))).limit(1);
      const orderId = anyRows[0]?.id ?? 0;
      if (anyRows[0]?.status === "cancelled")
        return { ok: true };
      if (!managerRestore)
        await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (managerRestore) {} else if (args.approvalId > 0) {
        const approval = await loadVoidApproval(ctx, args.approvalId);
        if (!approval || approval.status !== "approved" || approval.branchCode !== branch.code || approval.billId !== orderId) {
          throw new Error("Manager approval is not ready. Order was not cancelled — the manager must enter the correct code in the Manager section first.");
        }
      } else if (!await checkApprovalCodeLimited(ctx, "cancel", branch, args.managerPassword, "Order was not cancelled — only the manager can cancel a running order.")) {
        throw new Error("Running Order Cancel code is required. Order was not cancelled — only the manager can cancel a running order.");
      }
      const rows = await db.select().from(bills).where(and(eq(bills.id, orderId), eq(bills.branchCode, branch.code), eq(bills.status, "open"))).limit(1);
      if (!rows[0]) {
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      }
      await db.update(bills).set({
        status: "cancelled",
        closedAt: new Date,
        voidReason: args.reason
      }).where(and(eq(bills.id, orderId), eq(bills.branchCode, branch.code), eq(bills.status, "open")));
      if (args.approvalId > 0) {
        await db.update(voidApprovals).set({ status: "done", dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, args.approvalId));
      }
      await logSecurityEvent(ctx, {
        kind: "cancel_order",
        role: "branch",
        branchCode: branch.code,
        title: `Running order cancelled — Lofty ${branch.name} Branch`,
        detail: `Bill ${rows[0]?.billNo ?? orderId} · BD ${((rows[0]?.totalFils ?? 0) / 1000).toFixed(3)} · Reason: ${args.reason}`
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  settleBill: defineAction({
    description: "Settles a Pay Later (On Account) bill by recording how it was finally paid: Cash or Card.",
    request: object({
      ...branchAuth,
      id: number2().int().min(0),
      billClientRef: string2().trim().max(80).default(""),
      clientRef: clientRefField,
      payment: _enum(["Cash", "Card", "BenefitPay"]),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef || args.billClientRef);
      const doneV283 = await storedClientRefResult(ctx, "settleBill", args.clientRef);
      if (doneV283)
        return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      const db = ctx.db();
      const rows = await db.select().from(bills).where(and(args.billClientRef ? eq(bills.clientRef, args.billClientRef) : eq(bills.id, args.id), eq(bills.branchCode, branch.code))).limit(1);
      const bill = rows[0];
      if (!bill)
        throw new Error("Bill not found.");
      if (bill.status !== "paid") {
        throw new Error("This bill is not a paid Pay Later bill. Refresh and choose the bill again.");
      }
      if (!billSplits(bill).some((part) => part.payment === "On Account")) {
        const resultV287 = { ok: true };
        await saveClientRefResult(ctx, "settleBill", args.clientRef, resultV287);
        return resultV287;
      }
      const parts = billSplits(bill).map((part) => part.payment === "On Account" ? { payment: args.payment, amountFils: part.amountFils } : part);
      const merged = [];
      for (const part of parts) {
        const existing = merged.find((m) => m.payment === part.payment);
        if (existing)
          existing.amountFils += part.amountFils;
        else
          merged.push({ ...part });
      }
      await db.update(bills).set({
        payment: merged.map((part) => part.payment).join(" + "),
        paymentSplits: JSON.stringify(merged)
      }).where(eq(bills.id, bill.id));
      ctx.invalidateQueries();
      const resultV283 = { ok: true };
      await saveClientRefResult(ctx, "settleBill", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  branchHeartbeat: defineAction({
    description: "Branch device heartbeat while the branch login session is active (every 20 seconds, and on reconnect): the server records the branch as online with its last-seen time. If heartbeats stop for over 60 seconds the Owner/Manager bell shows one '<Branch> Branch is offline' notification with badge and sound; when heartbeats resume it shows one '<Branch> Branch is back online'. One presence row per branch, so refresh, multiple tabs/devices and reconnect retries never duplicate either notification. A clean Branch Logout sends state logout and no offline notification follows. Manager Branches shows Online/Offline and last seen from the same record.",
    request: object({
      ...branchAuth,
      state: _enum(["online", "logout"]).default("online")
    }),
    response: object({ ok: boolean2(), status: string2() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const now = new Date;
      const rows = await db.select().from(branchPresence).where(eq(branchPresence.branchCode, branch.code)).limit(1);
      const prev = rows[0];
      if (args.state === "logout") {
        const values = {
          branchCode: branch.code,
          state: "logout",
          lastSeenAt: now,
          lastOfflineAt: prev?.lastOfflineAt ?? null,
          lastOnlineAt: prev?.lastOnlineAt ?? null,
          updatedAt: now
        };
        if (prev) {
          await db.update(branchPresence).set(values).where(eq(branchPresence.branchCode, branch.code));
        } else {
          await db.insert(branchPresence).values(values);
        }
        return { ok: true, status: "logout" };
      }
      const wasOffline = prev && prev.state !== "logout" && now.getTime() - prev.lastSeenAt.getTime() > BRANCH_OFFLINE_AFTER_MS;
      const values = {
        branchCode: branch.code,
        state: "online",
        lastSeenAt: now,
        lastOfflineAt: wasOffline ? new Date(prev.lastSeenAt.getTime() + BRANCH_OFFLINE_AFTER_MS) : prev?.lastOfflineAt ?? null,
        lastOnlineAt: wasOffline ? now : prev?.lastOnlineAt ?? null,
        updatedAt: now
      };
      if (prev) {
        await db.update(branchPresence).set(values).where(eq(branchPresence.branchCode, branch.code));
      } else {
        await db.insert(branchPresence).values(values);
      }
      if (wasOffline)
        ctx.invalidateQueries();
      return { ok: true, status: "online" };
    }
  }),
  verifyWorkerPin: defineAction({
    description: "Checks the worker PIN for the logged-in branch (for now 123; only the manager changes it, in the Manager dashboard Worker PIN section); clicking Daily Inventory asks for it first, and only the correct PIN opens it. Cash In and punching ask for the Morning/Night Shift Code instead (verifyBranchShiftCode).",
    request: object({
      ...branchAuth,
      pin: string2().trim().min(1, "Enter the worker PIN").max(12)
    }),
    response: object({ ok: boolean2(), pinHash: string2() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return {
        ok: await checkWorkerPin(ctx, branch, args.pin),
        pinHash: await workerPinHash(ctx, branch)
      };
    }
  }),
  verifyBranchShiftCode: defineAction({
    description: "Checks the Morning Shift Code or Night Shift Code for the logged-in branch, whichever Bahrain shift is running now (Morning 6:00 am-6:00 pm, Night 6:00 pm-6:00 am). Clicking Cash In and every punching option (Sit & Eat, Pickup Order, Car Pickup, Home Delivery, Advance Order, Punch) asks for it first; only the current shift's correct code opens the option — the other shift's code is refused. Owner/Manager changes the codes in Settings > My Account; management sales never ask for a code.",
    request: object({
      ...branchAuth,
      code: string2().trim().min(1, "Enter the shift code").max(12)
    }),
    response: object({
      ok: boolean2(),
      shift: _enum(["morning", "night"]),
      shiftCodes: shiftCodeBundleSchema
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const shift = shiftCodeKindAt(new Date);
      return {
        ok: await checkBranchCode(ctx, shift, args.code),
        shift,
        shiftCodes: await shiftCodeBundle(ctx)
      };
    }
  }),
  getBranchLogoutSetting: defineAction({
    description: "Fresh Shop Logout Code ON/OFF state for the logged-in branch, checked on every Logout press so a manager switch change in My Account applies at once. Returns the code hash bundle for the offline check — never the plain code.",
    request: object({ ...branchAuth }),
    response: object({
      enabled: boolean2(),
      shiftCodes: shiftCodeBundleSchema
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const shiftCodes = await shiftCodeBundle(ctx);
      return { enabled: shiftCodes.shopLogoutEnabled, shiftCodes };
    }
  }),
  verifyShopLogoutCode: defineAction({
    description: "Checks the Shop Logout Code for the logged-in branch when the manager turned it ON in My Account > Shop Logout Code: only the correct code lets branch Logout happen, a wrong code keeps the branch logged in. When the switch is OFF no code is needed and ok is true. Returns the hash bundle for the offline check — never the plain code.",
    request: object({
      ...branchAuth,
      code: string2().trim().min(1, "Enter the Shop Logout Code").max(12)
    }),
    response: object({
      ok: boolean2(),
      enabled: boolean2(),
      shiftCodes: shiftCodeBundleSchema
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const enabled = await shopLogoutCodeEnabled(ctx);
      return {
        ok: !enabled || await checkBranchCode(ctx, "logout", args.code),
        enabled,
        shiftCodes: await shiftCodeBundle(ctx)
      };
    }
  }),
  verifyManagerPassword: defineAction({
    description: "Checks the manager password (the demo password lofty-manager until the manager creates the real one); only the correct manager password opens the bill cancel reason step. The manager system is separate from branch login — the real password is only with the owner/manager.",
    request: object({
      ...branchAuth,
      password: string2().min(1, "Enter the manager password").max(60)
    }),
    response: object({ ok: boolean2(), needsSetup: boolean2() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireApprovalNotLocked(ctx, "managerPassword", branch.code, "Manager");
      const ok = await checkManagerPassword(ctx, args.password);
      if (ok) {
        await clearApprovalFailures(ctx, "managerPassword", branch.code);
      } else {
        const { lockMs } = await recordApprovalFailure(ctx, {
          kind: "managerPassword",
          branchCode: branch.code,
          branchName: branch.name,
          label: "Manager"
        });
        if (lockMs > 0)
          throw new Error(approvalLockedMessage("Manager", lockMs));
      }
      return {
        ok,
        needsSetup: await storedManagerPasswordHash(ctx) === null
      };
    }
  }),
  managerSetupStatus: defineAction({
    description: "Tells whether the manager is still on the demo login. Until the manager sets the real Gmail/phone + password in My Account, the small demo login shown on the Owner/Manager login screen (demo Gmail/phone + demo password) opens the dashboard for checking; setting the real login stops the demo.",
    request: object({}),
    response: object({
      needsSetup: boolean2(),
      twoFactorEnabled: boolean2()
    }),
    async handler(ctx) {
      return {
        needsSetup: await storedManagerPasswordHash(ctx) === null,
        twoFactorEnabled: await managerTwoFactorEnabled(ctx)
      };
    }
  }),
  setupManagerPassword: defineAction({
    description: "Creates the real manager password for the first time and opens the Owner/Manager dashboard; the demo password lofty-manager stops working from then on. Needs the manager setup code, which shows only in the Manager dashboard My Account option (never on the login screen). Only the owner/manager should know the new password; it is what Void Bill and the Owner/Manager login ask for. Refused once a manager password already exists.",
    request: object({
      setupCode: string2().trim().min(1, "Enter the manager code").max(40),
      password: string2().min(1, "Enter the new manager password").max(60),
      device: string2().trim().max(80).default("")
    }),
    response: object({ token: string2() }),
    async handler(ctx, args) {
      if (await storedManagerPasswordHash(ctx) !== null) {
        throw new Error("Manager password is already set. Log in with the manager password.");
      }
      const givenCode = await sha256(`lofty-pos:manager-setup:${args.setupCode.toUpperCase()}`);
      if (givenCode !== MANAGER_SETUP_CODE_HASH) {
        throw new Error("Code is wrong. Manager password was not created — enter the manager code shown in My Account in the Manager dashboard.");
      }
      requireStrongPassword(args.password, "manager password");
      const db = ctx.db();
      const value = await sha256(`lofty-pos:manager-password:${args.password}`);
      await db.insert(settings).values({ key: "managerPassword", value });
      await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.password);
      await revokeSessions(ctx, { role: "manager" });
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager password created",
        detail: "The demo manager login no longer works."
      });
      ctx.invalidateQueries();
      return {
        token: await createAuthSession(ctx, "manager", "", args.device)
      };
    }
  }),
  managerLogin: defineAction({
    description: "Logs in the Owner/Manager dashboard with the manager Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch login. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: object({
      identifier: string2().trim().min(1, "Enter your Gmail or phone number").max(120),
      password: string2().min(1, "Enter your password").max(60),
      totpCode: string2().trim().max(10).default(""),
      device: string2().trim().max(80).default("")
    }),
    response: object({
      token: string2(),
      twoFactorRequired: boolean2(),
      twoFactorEnabled: boolean2()
    }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("manager"));
      const stored = await storedManagerPasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk = identifierMatches(args.identifier, MANAGER_DEMO_EMAIL, MANAGER_DEMO_PHONE) && args.password === MANAGER_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "managerEmail");
        const phone = await storedSetting(ctx, "managerPhone");
        const identityOk = !email && !phone || identifierMatches(args.identifier, email, phone);
        loginOk = identityOk && await checkManagerPassword(ctx, args.password);
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "manager",
          identifier: args.identifier
        });
        if (lockMs > 0)
          throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      if (await managerTwoFactorEnabled(ctx)) {
        if (!args.totpCode) {
          return { token: "", twoFactorRequired: true, twoFactorEnabled: true };
        }
        const secret = await securitySetting(ctx, "totpSecret");
        if (!await verifyTotp(secret, args.totpCode)) {
          const lockMs = await recordLoginFailure(ctx, {
            role: "manager",
            identifier: args.identifier,
            twoFactor: true
          });
          if (lockMs > 0)
            throw new Error(loginLockedMessage(lockMs));
          throw new Error("Two-factor code is wrong. Open your authenticator app and enter the current 6-digit code.");
        }
      }
      if (stored)
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.password);
      await Promise.all([
        recordLoginSuccess(ctx, "manager"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "manager",
          title: "Owner / Manager login",
          detail: args.device.trim()
        })
      ]);
      return {
        token: await createAuthSession(ctx, "manager", "", args.device),
        twoFactorRequired: false,
        twoFactorEnabled: await managerTwoFactorEnabled(ctx)
      };
    }
  }),
  managerSession: defineAction({
    description: "Checks a saved Owner/Manager session token; separate from branch login sessions.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      ok: boolean2(),
      autoLockMinutes: number2(),
      twoFactorEnabled: boolean2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return {
        ok: true,
        autoLockMinutes: await managerAutoLockMinutes(ctx),
        twoFactorEnabled: await managerTwoFactorEnabled(ctx)
      };
    }
  }),
  accountsSetupStatus: defineAction({
    description: "Tells whether Accounts is still on the demo login. Until the manager sets the real Accounts Gmail/phone + password in My Account (Accounts Login), the small demo login shown on the Accounts login screen (demo Gmail/phone + demo password) opens the Accounts dashboard for checking; setting the real login stops the demo.",
    request: object({}),
    response: object({ needsSetup: boolean2() }),
    async handler(ctx) {
      return {
        needsSetup: await storedAccountsPasswordHash(ctx) === null
      };
    }
  }),
  accountsLogin: defineAction({
    description: "Logs in the Accounts dashboard with the Accounts Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Accounts Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch and Owner/Manager login, and the Accounts session only opens finance actions server-side. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: object({
      identifier: string2().trim().min(1, "Enter your Gmail or phone number").max(120),
      password: string2().min(1, "Enter your password").max(60),
      device: string2().trim().max(80).default("")
    }),
    response: object({ token: string2() }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("accounts"));
      const stored = await storedAccountsPasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk = identifierMatches(args.identifier, ACCOUNTS_DEMO_EMAIL, ACCOUNTS_DEMO_PHONE) && args.password === ACCOUNTS_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "accountsEmail");
        const phone = await storedSetting(ctx, "accountsPhone");
        const identityOk = !email && !phone || identifierMatches(args.identifier, email, phone);
        loginOk = identityOk && await checkAccountsPassword(ctx, args.password);
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "accounts",
          identifier: args.identifier
        });
        if (lockMs > 0)
          throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      if (stored)
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.accounts, args.password);
      await Promise.all([
        recordLoginSuccess(ctx, "accounts"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "accounts",
          title: "Accounts login",
          detail: args.device.trim()
        })
      ]);
      return {
        token: await createAuthSession(ctx, "accounts", "", args.device)
      };
    }
  }),
  accountsSession: defineAction({
    description: "Checks a saved Accounts session token; separate from branch and Owner/Manager sessions.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireAccounts(ctx, args.token);
      return { ok: true };
    }
  }),
  getAccountsOverview: defineAction({
    description: "Accounts dashboard Overview (Accounts or Owner/Manager) with a date filter — Today, Last 7 Days, Last 30 Days or This Month: period sales, bills count, VAT 10% and payment split for all branches together, plus each branch's period sales, bills and VAT, and today's figures apart. Paid bills only; void, cancelled and running orders never count. Sale data stays for the full month — the date changing never makes it disappear (owner rule 2026-12-17). The top Total Sale (topCycle) is the same cycle as the Owner/Manager top dashboard: it stays until every active branch has done Cash Out, its sale after Cash Out is next-day sale held out of the top until then; only when all branches Cash Out does the new day start and that held sale show, with old bills kept in history/reports. The date changing alone never resets it. Finance summary only — no branch punching, approvals or manager controls.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      periodSalesFils: number2(),
      periodBills: number2(),
      periodVatFils: number2(),
      todaySalesFils: number2(),
      todayBills: number2(),
      todayVatFils: number2(),
      topCycle: topSaleCycleSchema,
      payments: array(object({
        payment: string2(),
        count: number2(),
        totalFils: number2()
      })),
      branches: array(object({
        name: string2(),
        code: string2(),
        periodSalesFils: number2(),
        periodBills: number2(),
        periodVatFils: number2(),
        todaySalesFils: number2(),
        todayBills: number2(),
        todayVatFils: number2(),
        cashOutDone: boolean2()
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const todayKey = bahrainDayKey(new Date);
      const { fromDay, toDay } = periodRange(args.period);
      const billRows = await db.select().from(bills).orderBy(desc(bills.id));
      const paidToday = billRows.filter((r) => r.status === "paid" && bahrainDayKey(r.closedAt ?? r.createdAt) === todayKey);
      const paidPeriod = billRows.filter((r) => {
        if (r.status !== "paid")
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const payMap = new Map;
      for (const name of SUMMARY_PAYMENTS) {
        payMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        for (const part of billSplits(r)) {
          const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
          cur.count += 1;
          cur.totalFils += part.amountFils;
          payMap.set(part.payment, cur);
        }
      }
      const allBranches = await loadBranches(ctx);
      const top = await loadTopSaleCycle(ctx, allBranches, billRows);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils: paidPeriod.reduce((sum, r) => sum + r.totalFils, 0),
        periodBills: paidPeriod.length,
        periodVatFils: paidPeriod.reduce((sum, r) => sum + r.vatFils, 0),
        todaySalesFils: paidToday.reduce((sum, r) => sum + r.totalFils, 0),
        todayBills: paidToday.length,
        todayVatFils: paidToday.reduce((sum, r) => sum + r.vatFils, 0),
        topCycle: top.cycle,
        payments: [...payMap.entries()].filter(([, v]) => v.count > 0).map(([payment, v]) => ({
          payment,
          count: v.count,
          totalFils: v.totalFils
        })),
        branches: allBranches.map((branch) => {
          const mine = paidToday.filter((r) => r.branchCode === branch.code);
          const minePeriod = paidPeriod.filter((r) => r.branchCode === branch.code);
          return {
            name: branch.name,
            code: branch.code,
            periodSalesFils: minePeriod.reduce((sum, r) => sum + r.totalFils, 0),
            periodBills: minePeriod.length,
            periodVatFils: minePeriod.reduce((sum, r) => sum + r.vatFils, 0),
            todaySalesFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
            todayBills: mine.length,
            todayVatFils: mine.reduce((sum, r) => sum + r.vatFils, 0),
            cashOutDone: top.doneCodes.has(branch.code)
          };
        })
      };
    }
  }),
  setAccountsLogin: defineAction({
    description: "Owner/Manager section My Account, Accounts Login: the manager sets or changes the Accounts login Gmail, phone number and password (Gmail or phone number or both; Accounts login works with either plus the same password). The current manager password is required (the demo manager password counts while the manager demo login is active). A new Accounts password is required while the Accounts demo login is active — setting the real login ends the Accounts demo; afterwards the new password can be left blank to keep the current one. Manager only — Accounts itself cannot change its login.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentManagerPassword: string2().min(1, "Enter the current manager password").max(60),
      email: string2().trim().max(120).default(""),
      phone: string2().trim().max(30).default(""),
      newPassword: string2().max(60).default("")
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentManagerPassword)) {
        throw new Error("Current manager password is wrong. Accounts login was not changed.");
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedAccountsPasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error("Set a new Accounts password with the Gmail / phone number. The Accounts demo login then stops.");
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "Accounts password");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentManagerPassword);
      await saveSetting(ctx, "accountsEmail", identity.email);
      await saveSetting(ctx, "accountsPhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(`lofty-pos:accounts-password:${args.newPassword}`);
        await saveSetting(ctx, "accountsPassword", value);
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.accounts, args.newPassword);
        await revokeSessions(ctx, { role: "accounts" });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Accounts login changed",
        detail: args.newPassword ? "New Accounts password set by Owner / Manager." : "Accounts Gmail / phone changed by Owner / Manager."
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  storeSetupStatus: defineAction({
    description: "Tells whether Store Keeper is still on the demo login. Until the manager sets the real Store Keeper Gmail/phone + password in My Account (Store Keeper Login), the small demo login shown on the Store Keeper login screen (demo Gmail/phone + demo password) opens the Store Keeper dashboard for checking; setting the real login stops the demo.",
    request: object({}),
    response: object({ needsSetup: boolean2() }),
    async handler(ctx) {
      return {
        needsSetup: await storedStorePasswordHash(ctx) === null
      };
    }
  }),
  storeLogin: defineAction({
    description: "Logs in the Store Keeper dashboard with the Store Keeper Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Store Keeper Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch, Owner/Manager and Accounts login, and the Store Keeper session only opens Stock, Daily Inventory, Waste Log and Suppliers view server-side. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: object({
      identifier: string2().trim().min(1, "Enter your Gmail or phone number").max(120),
      password: string2().min(1, "Enter your password").max(60),
      device: string2().trim().max(80).default("")
    }),
    response: object({ token: string2() }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("store"));
      const stored = await storedStorePasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk = identifierMatches(args.identifier, STORE_DEMO_EMAIL, STORE_DEMO_PHONE) && args.password === STORE_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "storeEmail");
        const phone = await storedSetting(ctx, "storePhone");
        const identityOk = !email && !phone || identifierMatches(args.identifier, email, phone);
        loginOk = identityOk && await checkStorePassword(ctx, args.password);
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "store",
          identifier: args.identifier
        });
        if (lockMs > 0)
          throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      if (stored)
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.store, args.password);
      await Promise.all([
        recordLoginSuccess(ctx, "store"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "store",
          title: "Store Keeper login",
          detail: args.device.trim()
        })
      ]);
      return {
        token: await createAuthSession(ctx, "store", "", args.device)
      };
    }
  }),
  storeSession: defineAction({
    description: "Checks a saved Store Keeper session token; separate from branch, Owner/Manager and Accounts sessions.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      return { ok: true };
    }
  }),
  setStoreLogin: defineAction({
    description: "Owner/Manager section My Account, Store Keeper Login: the manager sets or changes the Store Keeper login Gmail, phone number and password (Gmail or phone number or both; Store Keeper login works with either plus the same password). The current manager password is required (the demo manager password counts while the manager demo login is active). A new Store Keeper password is required while the Store Keeper demo login is active — setting the real login ends the Store Keeper demo; afterwards the new password can be left blank to keep the current one. Manager only — Store Keeper itself cannot change its login.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentManagerPassword: string2().min(1, "Enter the current manager password").max(60),
      email: string2().trim().max(120).default(""),
      phone: string2().trim().max(30).default(""),
      newPassword: string2().max(60).default("")
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentManagerPassword)) {
        throw new Error("Current manager password is wrong. Store Keeper login was not changed.");
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedStorePasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error("Set a new Store Keeper password with the Gmail / phone number. The Store Keeper demo login then stops.");
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "Store Keeper password");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentManagerPassword);
      await saveSetting(ctx, "storeEmail", identity.email);
      await saveSetting(ctx, "storePhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(`lofty-pos:store-password:${args.newPassword}`);
        await saveSetting(ctx, "storePassword", value);
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.store, args.newPassword);
        await revokeSessions(ctx, { role: "store" });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Store Keeper login changed",
        detail: args.newPassword ? "New Store Keeper password set by Owner / Manager." : "Store Keeper Gmail / phone changed by Owner / Manager."
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  getManagerDashboard: defineAction({
    description: "Owner/Manager dashboard (separate from branch login), live figures for all Lofty branches with the dashboard period from the small Today pill button — Today, Weekly (last 7 days), Monthly (this calendar month) or Yearly (this calendar year): period sales, bills, VAT 10% and payment split for all branches and each branch apart, today's void bills, cancelled orders and running orders, each branch's Cash In/Cash Out shift state including a shift that was never cashed out (its sale stays visible across midnight), and the recent void bills with the manager's written reason for each. Sale data stays for the full month — the date changing never makes it disappear (owner rule 2026-12-17). The top Total Sale (topCycle) stays until EVERY active branch has done Cash Out covering its sale — some branches Cash Out (e.g. 6 of 12) and the top total does not drop; a branch that Cash Outs stays done and its sale after that Cash Out is next-day sale that does not show in the top until every branch has cashed out; only then the new day starts, the top resets and that held next-day sale shows, while old bills stay in history and reports. The date changing alone never resets the top. Branch count comes from the live branch list, so a newly added branch must also Cash Out and a closed branch does not hold the reset back. Every figure opens its detail in the dashboard — branches, bills, void, running and Cash Out sections read listManagerBills / listManagerCashSummaries. The dashboard home cards read salesSeries (Daily Sales line points for the selected period, paid bills only), orderTypes (Total Revenue donut split by Sit & Eat / Pickup / Car Pickup / Home Delivery plus any other real order type), Total Orders = period paid bills, periodOpenOrders (Running Orders opened in the selected period and still unpaid — the all-time openOrdersCount stays for the Sales Report summary) and topSelling (Top Selling list: item name, quantity sold and amount from the selected period's paid bill lines, most-sold first, top 6) — all zero/empty when nothing is sold, never sample figures, and no Best Employees or customer count anywhere (owner order 2026-12-18).",
    request: object({
      token: string2().trim().min(1).max(200),
      period: dashboardPeriodSchema.default("today")
    }),
    response: object({
      generatedAt: string2(),
      dataEpoch: string2(),
      period: dashboardPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      periodSalesFils: number2(),
      periodBills: number2(),
      periodVatFils: number2(),
      todaySalesFils: number2(),
      todayBills: number2(),
      todayVatFils: number2(),
      topCycle: topSaleCycleSchema,
      todayVoidCount: number2(),
      todayVoidTotalFils: number2(),
      todayCancelledCount: number2(),
      todayCancelledTotalFils: number2(),
      openOrdersCount: number2(),
      openOrdersTotalFils: number2(),
      payments: array(object({
        payment: string2(),
        count: number2(),
        totalFils: number2()
      })),
      salesSeries: array(object({
        label: string2(),
        salesFils: number2(),
        bills: number2()
      })),
      orderTypes: array(object({
        orderType: string2(),
        count: number2(),
        totalFils: number2()
      })),
      periodOpenOrdersCount: number2(),
      periodOpenOrdersTotalFils: number2(),
      topSelling: array(object({
        name: string2(),
        qty: number2(),
        salesFils: number2(),
        bills: number2()
      })),
      branches: array(object({
        name: string2(),
        code: string2(),
        periodSalesFils: number2(),
        periodBills: number2(),
        todaySalesFils: number2(),
        todayBills: number2(),
        todayVoidCount: number2(),
        todayVoidTotalFils: number2(),
        todayCancelledCount: number2(),
        todayCancelledTotalFils: number2(),
        openOrdersCount: number2(),
        openOrdersTotalFils: number2(),
        cashInFils: number2(),
        cashOutEntryFils: number2(),
        shiftOpen: boolean2(),
        shiftPending: boolean2(),
        shiftSalesFils: number2(),
        shiftBills: number2(),
        lastCashInAt: string2().nullable(),
        lastCashOutAt: string2().nullable(),
        cashOutDone: boolean2(),
        onlineStatus: string2(),
        lastSeenAt: string2().nullable()
      })),
      recentVoidBills: array(object({
        branchCode: string2(),
        branchName: string2(),
        billNo: number2(),
        orderType: string2(),
        payment: string2(),
        totalFils: number2(),
        voidReason: string2(),
        closedAt: string2().nullable(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const todayKey = bahrainDayKey(new Date);
      const [billRows, movementRows, allBranches] = await Promise.all([
        db.select().from(bills).orderBy(desc(bills.id)),
        db.select().from(cashMovements).orderBy(desc(cashMovements.id)),
        loadBranches(ctx)
      ]);
      const effectiveAt = (r) => r.closedAt ?? r.createdAt;
      const todayRows = billRows.filter((r) => bahrainDayKey(effectiveAt(r)) === todayKey);
      const { fromDay, toDay } = periodRange(args.period);
      const periodRows = billRows.filter((r) => {
        const key = bahrainDayKey(effectiveAt(r));
        return key >= fromDay && key <= toDay;
      });
      const todayMovements = movementRows.filter((m) => bahrainDayKey(m.createdAt) === todayKey);
      const top = await loadTopSaleCycle(ctx, allBranches, billRows);
      const presenceRows = await ensureBranchPresence(ctx, allBranches);
      const presenceByCode = new Map(presenceRows.map((r) => [r.branchCode, r]));
      const branches = await Promise.all(allBranches.map(async (branch) => {
        const mine = todayRows.filter((r) => r.branchCode === branch.code);
        const paid = mine.filter((r) => r.status === "paid");
        const voided = mine.filter((r) => r.status === "void");
        const cancelled = mine.filter((r) => r.status === "cancelled");
        const open = billRows.filter((r) => r.branchCode === branch.code && r.status === "open");
        const myMovements = todayMovements.filter((m) => m.branchCode === branch.code);
        const shift = await loadShiftStatus(ctx, branch);
        const periodPaid = periodRows.filter((r) => r.branchCode === branch.code && r.status === "paid");
        return {
          name: branch.name,
          code: branch.code,
          periodSalesFils: periodPaid.reduce((s, r) => s + r.totalFils, 0),
          periodBills: periodPaid.length,
          todaySalesFils: paid.reduce((s, r) => s + r.totalFils, 0),
          todayBills: paid.length,
          todayVoidCount: voided.length,
          todayVoidTotalFils: voided.reduce((s, r) => s + r.totalFils, 0),
          todayCancelledCount: cancelled.length,
          todayCancelledTotalFils: cancelled.reduce((s, r) => s + r.totalFils, 0),
          openOrdersCount: open.length,
          openOrdersTotalFils: open.reduce((s, r) => s + r.totalFils, 0),
          cashInFils: myMovements.filter((m) => m.kind === "in").reduce((s, m) => s + m.amountFils, 0),
          cashOutEntryFils: myMovements.filter((m) => m.kind === "out").reduce((s, m) => s + m.amountFils, 0),
          shiftOpen: shift.unlocked,
          shiftPending: shift.shiftPending,
          shiftSalesFils: shift.shiftSalesFils,
          shiftBills: shift.shiftBills,
          lastCashInAt: shift.lastCashInAt,
          lastCashOutAt: shift.lastCashOutAt,
          cashOutDone: top.doneCodes.has(branch.code),
          onlineStatus: presenceStatus(presenceByCode.get(branch.code), new Date).status,
          lastSeenAt: (() => {
            const seen = presenceByCode.get(branch.code)?.lastSeenAt;
            return seen && seen.getTime() > 0 ? seen.toISOString() : null;
          })()
        };
      }));
      const paidToday = todayRows.filter((r) => r.status === "paid");
      const paidPeriod = periodRows.filter((r) => r.status === "paid");
      const voidToday = todayRows.filter((r) => r.status === "void");
      const cancelledToday = todayRows.filter((r) => r.status === "cancelled");
      const openAll = billRows.filter((r) => r.status === "open");
      const payMap = new Map;
      for (const name of SUMMARY_PAYMENTS) {
        payMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        for (const part of billSplits(r)) {
          const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
          cur.count += 1;
          cur.totalFils += part.amountFils;
          payMap.set(part.payment, cur);
        }
      }
      const salesSeries = [];
      if (args.period === "today") {
        const bucketLabels = [
          "12 AM",
          "3 AM",
          "6 AM",
          "9 AM",
          "12 PM",
          "3 PM",
          "6 PM",
          "9 PM"
        ];
        for (const label of bucketLabels)
          salesSeries.push({ label, salesFils: 0, bills: 0 });
        for (const r of paidPeriod) {
          const hour = new Date(effectiveAt(r).getTime() + BH_OFFSET_MS).getUTCHours();
          const bucket = salesSeries[Math.floor(hour / 3)];
          if (bucket) {
            bucket.salesFils += r.totalFils;
            bucket.bills += 1;
          }
        }
      } else if (args.period === "yearly") {
        const monthLabels = [
          "Jan",
          "Feb",
          "Mar",
          "Apr",
          "May",
          "Jun",
          "Jul",
          "Aug",
          "Sep",
          "Oct",
          "Nov",
          "Dec"
        ];
        const lastMonth = Number(toDay.slice(5, 7));
        for (let m = 1;m <= lastMonth; m++) {
          salesSeries.push({
            label: monthLabels[m - 1] ?? "",
            salesFils: 0,
            bills: 0
          });
        }
        for (const r of paidPeriod) {
          const month = Number(bahrainDayKey(effectiveAt(r)).slice(5, 7));
          const bucket = salesSeries[month - 1];
          if (bucket) {
            bucket.salesFils += r.totalFils;
            bucket.bills += 1;
          }
        }
      } else {
        const dayMs = 24 * 60 * 60 * 1000;
        const startMs = new Date(`${fromDay}T00:00:00Z`).getTime();
        const endMs = new Date(`${toDay}T00:00:00Z`).getTime();
        const byDay = new Map;
        for (const r of paidPeriod) {
          const key = bahrainDayKey(effectiveAt(r));
          const cur = byDay.get(key) ?? { salesFils: 0, bills: 0 };
          cur.salesFils += r.totalFils;
          cur.bills += 1;
          byDay.set(key, cur);
        }
        for (let ms = startMs;ms <= endMs; ms += dayMs) {
          const key = new Date(ms).toISOString().slice(0, 10);
          const cur = byDay.get(key) ?? { salesFils: 0, bills: 0 };
          salesSeries.push({
            label: args.period === "last7" || args.period === "weekly" ? `${new Date(ms).toLocaleDateString("en-GB", {
              weekday: "short",
              timeZone: "UTC"
            })} ${key.slice(8)}` : key.slice(8),
            salesFils: cur.salesFils,
            bills: cur.bills
          });
        }
      }
      const orderTypeMap = new Map;
      for (const name of [
        "Sit & Eat",
        "Pickup",
        "Car Pickup",
        "Home Delivery"
      ]) {
        orderTypeMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        const name = r.orderType.trim() || "Pickup";
        const cur = orderTypeMap.get(name) ?? { count: 0, totalFils: 0 };
        cur.count += 1;
        cur.totalFils += r.totalFils;
        orderTypeMap.set(name, cur);
      }
      const periodOpen = openAll.filter((r) => {
        const key = bahrainDayKey(r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const periodLines = paidPeriod.length ? await db.select().from(billLines).where(inArray(billLines.billId, paidPeriod.map((r) => r.id))) : [];
      const topMap = new Map;
      for (const line of periodLines) {
        const name = line.name.trim() || "Item";
        const row = topMap.get(name) ?? {
          name,
          qty: 0,
          salesFils: 0,
          billIds: new Set
        };
        row.qty += line.qty;
        row.salesFils += line.priceFils * line.qty;
        row.billIds.add(line.billId);
        topMap.set(name, row);
      }
      const topSelling = [...topMap.values()].map((r) => ({
        name: r.name,
        qty: r.qty,
        salesFils: r.salesFils,
        bills: r.billIds.size
      })).sort((a, b) => b.qty - a.qty || b.salesFils - a.salesFils || a.name.localeCompare(b.name)).slice(0, 6);
      return {
        generatedAt: new Date().toISOString(),
        dataEpoch: await loadDataEpoch(ctx),
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils: paidPeriod.reduce((s, r) => s + r.totalFils, 0),
        periodBills: paidPeriod.length,
        periodVatFils: paidPeriod.reduce((s, r) => s + r.vatFils, 0),
        todaySalesFils: paidToday.reduce((s, r) => s + r.totalFils, 0),
        todayBills: paidToday.length,
        todayVatFils: paidToday.reduce((s, r) => s + r.vatFils, 0),
        topCycle: top.cycle,
        todayVoidCount: voidToday.length,
        todayVoidTotalFils: voidToday.reduce((s, r) => s + r.totalFils, 0),
        todayCancelledCount: cancelledToday.length,
        todayCancelledTotalFils: cancelledToday.reduce((s, r) => s + r.totalFils, 0),
        openOrdersCount: openAll.length,
        openOrdersTotalFils: openAll.reduce((s, r) => s + r.totalFils, 0),
        payments: [...payMap.entries()].filter(([, v]) => v.count > 0).map(([payment, v]) => ({
          payment,
          count: v.count,
          totalFils: v.totalFils
        })),
        salesSeries,
        orderTypes: [...orderTypeMap.entries()].map(([orderType, v]) => ({
          orderType,
          count: v.count,
          totalFils: v.totalFils
        })),
        periodOpenOrdersCount: periodOpen.length,
        periodOpenOrdersTotalFils: periodOpen.reduce((s, r) => s + r.totalFils, 0),
        topSelling,
        branches,
        recentVoidBills: billRows.filter((r) => r.status === "void").slice(0, 30).map((r) => ({
          branchCode: r.branchCode,
          branchName: branches.find((b) => b.code === r.branchCode)?.name ?? r.branchCode,
          billNo: r.billNo,
          orderType: r.orderType,
          payment: r.payment,
          totalFils: r.totalFils,
          voidReason: r.voidReason,
          closedAt: r.closedAt ? r.closedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString()
        }))
      };
    }
  }),
  getManagerSalesReport: defineAction({
    description: "Owner/Manager Sales Report: Daily Sale (each day with its date, last 31 days), Weekly Sale (each Monday–Sunday week, last 8 weeks) or Monthly Sale (each month, last 6 months) — every row shows each branch's sale apart plus the all-branches total, bills count and VAT 10%. Paid bills only, Bahrain time. Manager only.",
    request: object({
      token: string2().trim().min(1).max(200),
      mode: _enum(["daily", "weekly", "monthly"])
    }),
    response: object({
      mode: _enum(["daily", "weekly", "monthly"]),
      generatedAt: string2(),
      rows: array(object({
        key: string2(),
        label: string2(),
        fromDay: string2(),
        toDay: string2(),
        totalSalesFils: number2(),
        totalBills: number2(),
        totalVatFils: number2(),
        branches: array(object({
          code: string2(),
          name: string2(),
          salesFils: number2(),
          bills: number2(),
          vatFils: number2()
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(bills)).filter((r) => r.status === "paid");
      const dayOf = (r) => bahrainDayKey(r.closedAt ?? r.createdAt);
      const todayKey = bahrainDayKey(new Date);
      const dayMs = 24 * 60 * 60 * 1000;
      const keyOfMs = (ms) => new Date(ms).toISOString().slice(0, 10);
      const todayMs = new Date(`${todayKey}T00:00:00Z`).getTime();
      const ranges = [];
      if (args.mode === "daily") {
        for (let i = 0;i < 31; i++) {
          const key = keyOfMs(todayMs - i * dayMs);
          ranges.push({ key, label: key, fromDay: key, toDay: key });
        }
      } else if (args.mode === "weekly") {
        const dow = new Date(todayMs).getUTCDay();
        const mondayMs = todayMs - (dow + 6) % 7 * dayMs;
        for (let i = 0;i < 8; i++) {
          const from = mondayMs - i * 7 * dayMs;
          ranges.push({
            key: keyOfMs(from),
            label: `${keyOfMs(from)} – ${keyOfMs(from + 6 * dayMs)}`,
            fromDay: keyOfMs(from),
            toDay: keyOfMs(from + 6 * dayMs)
          });
        }
      } else {
        const [y = 2026, m = 1] = todayKey.split("-").map(Number);
        for (let i = 0;i < 6; i++) {
          const d = new Date(Date.UTC(y, m - 1 - i, 1));
          const yy = d.getUTCFullYear();
          const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
          const last = new Date(Date.UTC(yy, d.getUTCMonth() + 1, 0));
          ranges.push({
            key: `${yy}-${mm}`,
            label: `${yy}-${mm}`,
            fromDay: `${yy}-${mm}-01`,
            toDay: keyOfMs(last.getTime())
          });
        }
      }
      const rows = ranges.map((range) => {
        const inRange = paid.filter((r) => {
          const key = dayOf(r);
          return key >= range.fromDay && key <= range.toDay;
        });
        return {
          ...range,
          totalSalesFils: inRange.reduce((sum, r) => sum + r.totalFils, 0),
          totalBills: inRange.length,
          totalVatFils: inRange.reduce((sum, r) => sum + r.vatFils, 0),
          branches: branches.map((branch) => {
            const mine = inRange.filter((r) => r.branchCode === branch.code);
            return {
              code: branch.code,
              name: branch.name,
              salesFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
              bills: mine.length,
              vatFils: mine.reduce((sum, r) => sum + r.vatFils, 0)
            };
          })
        };
      });
      return {
        mode: args.mode,
        generatedAt: new Date().toISOString(),
        rows
      };
    }
  }),
  getShiftSalesReport: defineAction({
    description: "Morning Shift / Night Shift sales split for Owner/Manager Sales Report and Accounts Overview: Total Sales (existing paid total, unchanged), Morning Shift sales + orders (6:00 am-6:00 pm Bahrain) and Night Shift sales + orders (6:00 pm-6:00 am), all branches together and every branch apart, with the full paid-bill details for print/download. No lock and no code in management — Morning and Night show straight away. Branch and Store Keeper logins cannot open it.",
    request: object({
      ...managerAuth,
      period: dashboardPeriodSchema.default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: dashboardPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      total: object({
        salesFils: number2(),
        orders: number2(),
        vatFils: number2()
      }),
      morning: object({
        salesFils: number2(),
        orders: number2(),
        vatFils: number2()
      }),
      night: object({
        salesFils: number2(),
        orders: number2(),
        vatFils: number2()
      }),
      branches: array(object({
        code: string2(),
        name: string2(),
        totalSalesFils: number2(),
        totalOrders: number2(),
        totalVatFils: number2(),
        morningSalesFils: number2(),
        morningOrders: number2(),
        morningVatFils: number2(),
        nightSalesFils: number2(),
        nightOrders: number2(),
        nightVatFils: number2()
      })),
      bills: array(object({ ...billSchema.shape, branchName: string2() }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(bills)).filter((r) => {
        if (r.status !== "paid")
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      }).sort((a, b) => (b.closedAt ?? b.createdAt).getTime() - (a.closedAt ?? a.createdAt).getTime());
      const morningBills = paid.filter((r) => paidBillSalesShift(r) === "morning");
      const nightBills = paid.filter((r) => paidBillSalesShift(r) === "night");
      const totalsOf = (list) => ({
        salesFils: list.reduce((sum, r) => sum + r.totalFils, 0),
        orders: list.length,
        vatFils: list.reduce((sum, r) => sum + r.vatFils, 0)
      });
      const lines = paid.length ? await db.select().from(billLines).where(inArray(billLines.billId, paid.map((r) => r.id))) : [];
      const byBill = new Map;
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        total: totalsOf(paid),
        morning: totalsOf(morningBills),
        night: totalsOf(nightBills),
        branches: branches.map((branch) => {
          const mine = paid.filter((r) => r.branchCode === branch.code);
          const mineMorning = mine.filter((r) => paidBillSalesShift(r) === "morning");
          const mineNight = mine.filter((r) => paidBillSalesShift(r) === "night");
          const t = totalsOf(mine);
          const m = totalsOf(mineMorning);
          const n = totalsOf(mineNight);
          return {
            code: branch.code,
            name: branch.name,
            totalSalesFils: t.salesFils,
            totalOrders: t.orders,
            totalVatFils: t.vatFils,
            morningSalesFils: m.salesFils,
            morningOrders: m.orders,
            morningVatFils: m.vatFils,
            nightSalesFils: n.salesFils,
            nightOrders: n.orders,
            nightVatFils: n.vatFils
          };
        }),
        bills: paid.map((r) => ({
          ...toBill(r, byBill.get(r.id) ?? []),
          branchName: branchNameOf(r.branchCode, branches)
        }))
      };
    }
  }),
  setBranchCode: defineAction({
    description: "Owner/Manager Settings > My Account only — Morning Shift Code, Night Shift Code and Manager Code settings (the password/code section only, never inside Sales Report or Accounts): change one numeric code with its current code, or reset it back to the demo code for checking. Morning/Night codes then apply in branches at Cash In and punching; Manager Code is the existing manager approval code. The current code always shows plain on its My Account screen for the manager (demo or own-set alike, owner order 2026-12-19). Accounts, Branch and Store Keeper cannot change any code and never receive the current values.",
    request: object({
      ...managerAuth,
      kind: _enum(["morning", "night", "manager", "logout"]),
      currentCode: string2().trim().min(1, "Enter the current code").max(12),
      newCode: string2().trim().max(12).default(""),
      resetDemo: boolean2().default(false)
    }),
    response: object({
      ok: boolean2(),
      kind: _enum(["morning", "night", "manager", "logout"]),
      demoActive: boolean2(),
      currentCode: string2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const label = BRANCH_CODE_LABELS[args.kind];
      if (!await checkBranchCode(ctx, args.kind, args.currentCode)) {
        throw new Error(`Current ${label} is wrong. The ${label} was not changed.`);
      }
      if (args.resetDemo) {
        for (const other of ["morning", "night", "manager", "logout"]) {
          if (other === args.kind)
            continue;
          if (await checkBranchCode(ctx, other, BRANCH_CODE_DEMO[args.kind])) {
            throw new Error(`${label} demo code is the same as the current ${BRANCH_CODE_LABELS[other]}. Change the ${BRANCH_CODE_LABELS[other]} first, then reset. Nothing was changed.`);
          }
        }
        await saveSecuritySetting(ctx, BRANCH_CODE_KEYS[args.kind], "");
        await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[args.kind], "");
      } else {
        if (!/^[0-9]{3,8}$/.test(args.newCode)) {
          throw new Error(`New ${label} must be 3 to 8 numbers only, e.g. 2468. It was not saved.`);
        }
        for (const other of ["morning", "night", "manager", "logout"]) {
          if (other === args.kind)
            continue;
          if (await checkBranchCode(ctx, other, args.newCode)) {
            throw new Error(`New ${label} is the same as the current ${BRANCH_CODE_LABELS[other]}. Choose a different code. It was not saved.`);
          }
        }
        await saveSecuritySetting(ctx, BRANCH_CODE_KEYS[args.kind], await branchCodeHash(args.kind, args.newCode));
        await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[args.kind], args.newCode);
      }
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${label} changed`,
        detail: args.resetDemo ? `${label} reset to the demo code by Owner / Manager.` : `New ${label} set by Owner / Manager.`
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        kind: args.kind,
        demoActive: await branchCodeDemoActive(ctx, args.kind),
        currentCode: await currentBranchCodeValue(ctx, args.kind)
      };
    }
  }),
  setShopLogoutCodeEnabled: defineAction({
    description: "Owner/Manager My Account > Shop Logout Code only: turns the Shop Logout Code ON or OFF. Default OFF — branch Logout direct with no code. ON — pressing Logout in a branch asks for the Shop Logout Code first (checked on the server, cached hash offline) and only the correct code logs the branch out. Only Shop/Branch logout; Owner/Manager, Accounts and Store Keeper logout never ask for it. Branch, Accounts and Store Keeper cannot change this switch and never receive the current code plain.",
    request: object({ clientRef: clientRefField, ...managerAuth, enabled: boolean2() }),
    response: object({ ok: boolean2(), enabled: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "setShopLogoutCodeEnabled", args.clientRef);
      if (doneV285)
        return doneV285;
      await saveSecuritySetting(ctx, "shopLogoutCodeEnabled", args.enabled ? "1" : "0");
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: args.enabled ? "Shop Logout Code turned ON" : "Shop Logout Code turned OFF",
        detail: args.enabled ? "Branch Logout now asks for the Shop Logout Code first." : "Branch Logout is direct again, no code."
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true, enabled: args.enabled };
      await saveClientRefResult(ctx, "setShopLogoutCodeEnabled", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getTopSellingItems: defineAction({
    description: "Top Selling Items for Owner/Manager and Store Keeper (owner order 2026-12-17): which item sold the most, ranked with the most-sold item first, with quantity sold, item sales amount and bills count — all branches together and every branch apart — for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Paid bills only; void, cancelled and running orders never count. Branch and Accounts logins cannot open it.",
    request: object({
      ...managerAuth,
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalQty: number2(),
      totalSalesFils: number2(),
      totalBills: number2(),
      items: array(object({
        name: string2(),
        qty: number2(),
        salesFils: number2(),
        bills: number2()
      })),
      branches: array(object({
        code: string2(),
        name: string2(),
        totalQty: number2(),
        totalSalesFils: number2(),
        totalBills: number2(),
        items: array(object({
          name: string2(),
          qty: number2(),
          salesFils: number2(),
          bills: number2()
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(bills)).filter((r) => {
        if (r.status !== "paid")
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const billBranch = new Map(paid.map((r) => [r.id, r.branchCode]));
      const lines = paid.length ? await db.select().from(billLines).where(inArray(billLines.billId, paid.map((r) => r.id))) : [];
      const addLine = (map, line) => {
        const name = line.name.trim() || "Item";
        const row = map.get(name) ?? {
          name,
          qty: 0,
          salesFils: 0,
          billIds: new Set
        };
        row.qty += line.qty;
        row.salesFils += line.priceFils * line.qty;
        row.billIds.add(line.billId);
        map.set(name, row);
      };
      const ranked = (map) => [...map.values()].map((r) => ({
        name: r.name,
        qty: r.qty,
        salesFils: r.salesFils,
        bills: r.billIds.size
      })).sort((a, b) => b.qty - a.qty || b.salesFils - a.salesFils || a.name.localeCompare(b.name));
      const allMap = new Map;
      const branchMaps = new Map;
      for (const line of lines) {
        addLine(allMap, line);
        const code = billBranch.get(line.billId) ?? "";
        const map = branchMaps.get(code) ?? new Map;
        addLine(map, line);
        branchMaps.set(code, map);
      }
      const items2 = ranked(allMap);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        totalQty: items2.reduce((s, i) => s + i.qty, 0),
        totalSalesFils: items2.reduce((s, i) => s + i.salesFils, 0),
        totalBills: paid.length,
        items: items2,
        branches: branches.map((branch) => {
          const branchItems = ranked(branchMaps.get(branch.code) ?? new Map);
          return {
            code: branch.code,
            name: branch.name,
            totalQty: branchItems.reduce((s, i) => s + i.qty, 0),
            totalSalesFils: branchItems.reduce((s, i) => s + i.salesFils, 0),
            totalBills: paid.filter((r) => r.branchCode === branch.code).length,
            items: branchItems
          };
        })
      };
    }
  }),
  getManagerIngredientUsage: defineAction({
    description: "Owner/Manager only Ingredient Usage report: how much of each ingredient was actually used, worked out from the recipe snapshot taken when each bill was settled (recipe quantity per item x quantity sold — e.g. Hot V60 with Coffee 20 g sold 20 times = Coffee 400 g). Totals come back in base-unit milli (g x 1000, ml x 1000, pcs x 1000) with a per-item breakdown (menu item, quantity sold, ingredient used) so the manager can verify every total. Today, Last 7 Days, Last 30 Days or This Month (Bahrain time), all branches together or one branch. Paid bills only: running/unpaid orders count only after settling, void and cancelled bills never count, and a paid refund reverses its share of the usage. Later recipe edits never change a settled bill's snapshot. Branch, Accounts and Store Keeper logins cannot open it and never receive recipe or usage data.",
    request: object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
      branchCode: string2().trim().max(20).default("")
    }),
    response: object({
      generatedAt: string2(),
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      branchCode: string2(),
      branches: array(object({ code: string2(), name: string2() })),
      totalBills: number2(),
      ingredients: array(object({
        name: string2(),
        baseUnit: _enum(["g", "ml", "pcs"]),
        totalBaseMilli: number2(),
        items: array(object({
          itemName: string2(),
          qtySold: number2(),
          usageBaseMilli: number2()
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const branchCode = branches.some((b) => b.code === args.branchCode) ? args.branchCode : "";
      const paid = (await db.select().from(bills)).filter((r) => {
        if (r.status !== "paid")
          return false;
        if (branchCode && r.branchCode !== branchCode)
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const billById = new Map(paid.map((r) => [r.id, r]));
      const paidRefundByBill = new Map;
      if (paid.length > 0) {
        const refundRows = await db.select().from(refunds).where(eq(refunds.status, "paid"));
        for (const refund of refundRows) {
          if (!billById.has(refund.billId))
            continue;
          paidRefundByBill.set(refund.billId, (paidRefundByBill.get(refund.billId) ?? 0) + refund.amountFils);
        }
      }
      const usageRows = paid.length ? await db.select().from(billIngredientUsage).where(inArray(billIngredientUsage.billId, paid.map((r) => r.id))) : [];
      const byIngredient = new Map;
      const countedBills = new Set;
      for (const row of usageRows) {
        const bill = billById.get(row.billId);
        if (!bill)
          continue;
        const refunded = paidRefundByBill.get(row.billId) ?? 0;
        const factor = bill.totalFils > 0 ? Math.max(0, 1 - refunded / bill.totalFils) : refunded > 0 ? 0 : 1;
        if (factor <= 0)
          continue;
        countedBills.add(row.billId);
        const key = `${row.ingredientName.trim().toLowerCase()}|${row.baseUnit}`;
        const ingredient = byIngredient.get(key) ?? {
          name: row.ingredientName.trim(),
          baseUnit: row.baseUnit,
          totalBaseMilli: 0,
          items: new Map
        };
        const used = Math.round(row.usageBaseMilli * factor);
        ingredient.totalBaseMilli += used;
        const itemKey = `${row.itemId}|${row.itemName}`;
        const item = ingredient.items.get(itemKey) ?? {
          itemName: row.itemName,
          qtySold: 0,
          usageBaseMilli: 0
        };
        item.qtySold += row.itemQty * factor;
        item.usageBaseMilli += used;
        ingredient.items.set(itemKey, item);
        byIngredient.set(key, ingredient);
      }
      const ingredients = [...byIngredient.values()].map((ingredient) => ({
        name: ingredient.name,
        baseUnit: ingredient.baseUnit,
        totalBaseMilli: ingredient.totalBaseMilli,
        items: [...ingredient.items.values()].map((item) => ({
          itemName: item.itemName,
          qtySold: Math.round(item.qtySold * 1000) / 1000,
          usageBaseMilli: item.usageBaseMilli
        })).sort((a, b) => b.usageBaseMilli - a.usageBaseMilli || a.itemName.localeCompare(b.itemName))
      })).filter((ingredient) => ingredient.totalBaseMilli > 0).sort((a, b) => a.name.localeCompare(b.name) || a.baseUnit.localeCompare(b.baseUnit));
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        branchCode,
        branches: branches.map((b) => ({ code: b.code, name: b.name })),
        totalBills: countedBills.size,
        ingredients
      };
    }
  }),
  getManagerVatReport: defineAction({
    description: "Owner/Manager and Accounts dashboard VAT section (finance only, never in a branch login): VAT collected per branch for all Lofty branches plus the total VAT, for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Each branch row has sales, VAT collected and bills count; VAT is the same 10% VAT-included figure stored on each paid bill, so it matches bills, receipts and Cash Out. Void, cancelled and running orders never count.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: _enum(["today", "last7", "last30", "month"]).default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: _enum(["today", "last7", "last30", "month"]),
      fromDay: string2(),
      toDay: string2(),
      vatPct: number2(),
      vatTrn: string2(),
      totalSalesFils: number2(),
      totalVatFils: number2(),
      totalBills: number2(),
      branches: array(object({
        name: string2(),
        code: string2(),
        salesFils: number2(),
        vatFils: number2(),
        bills: number2()
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const todayKey = bahrainDayKey(new Date);
      const fromDay = args.period === "today" ? todayKey : args.period === "last7" ? bahrainDayKey(bahrainDayStart(6)) : args.period === "last30" ? bahrainDayKey(bahrainDayStart(29)) : `${todayKey.slice(0, 7)}-01`;
      const rows = await db.select().from(bills);
      const paid = rows.filter((r) => {
        if (r.status !== "paid")
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= todayKey;
      });
      const branches = (await loadBranches(ctx)).map((branch) => {
        const mine = paid.filter((r) => r.branchCode === branch.code);
        return {
          name: branch.name,
          code: branch.code,
          salesFils: mine.reduce((s, r) => s + r.totalFils, 0),
          vatFils: mine.reduce((s, r) => s + r.vatFils, 0),
          bills: mine.length
        };
      });
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        vatPct: VAT_PCT,
        vatTrn: (await loadSettings(ctx)).vatTrn,
        totalSalesFils: branches.reduce((s, b) => s + b.salesFils, 0),
        totalVatFils: branches.reduce((s, b) => s + b.vatFils, 0),
        totalBills: branches.reduce((s, b) => s + b.bills, 0),
        branches
      };
    }
  }),
  getManagerProfitReport: defineAction({
    description: "Owner/Manager and Accounts dashboard Profit & Loss section (finance only, never in a branch login): profit and the full loss figures together in one place for all Lofty branches plus the total, for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Owner rule 2026-12-17: Loss holds ONLY these seven options and nothing else — Paid Refunds, Waste Loss (wastage), Short Cash, Over Cash, Void Bills, Cancelled Orders and Pending Refunds. Expenses are NOT in Loss (expenses are their own separate option); discount and supplier due are not in Loss either. Total Loss = Paid Refunds + Waste Loss + Short Cash at Cash Out − Over Cash found at Cash Out; Profit = net sales (paid sales minus the 10% VAT included) minus Total Loss. Void Bills and Cancelled Orders are lost sale (no sale was ever recorded) and Pending Refunds are still to pay, so those three show in Loss with full detail but are not added into Total Loss — a pending refund joins Total Loss only when it is marked paid, in that period, so nothing ever counts twice. Paid refunds count in the period they were marked paid; waste loss in the period of the waste date; short/over cash in the period of the Cash Out; void/cancelled in the period they were voided/cancelled; pending refunds are all dates until paid. Every one of the seven options also returns its full 1-by-1 detail (branch, bill number, amount, reason, date/time, items) for the screen, print, PDF and Backup. There is no item-cost system, so no cost is invented.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: _enum(["today", "last7", "last30", "month"]).default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: _enum(["today", "last7", "last30", "month"]),
      fromDay: string2(),
      toDay: string2(),
      totalSalesFils: number2(),
      totalVatFils: number2(),
      totalNetSalesFils: number2(),
      totalPaidRefundsFils: number2(),
      totalPaidRefundsCount: number2(),
      totalWasteLossFils: number2(),
      totalWasteCount: number2(),
      totalShortCashFils: number2(),
      totalShortCashCount: number2(),
      totalOverCashFils: number2(),
      totalOverCashCount: number2(),
      totalLossFils: number2(),
      totalProfitFils: number2(),
      totalBills: number2(),
      totalVoidCount: number2(),
      totalVoidTotalFils: number2(),
      totalCancelledCount: number2(),
      totalCancelledTotalFils: number2(),
      totalPendingRefundsFils: number2(),
      totalPendingRefundsCount: number2(),
      branches: array(object({
        name: string2(),
        code: string2(),
        salesFils: number2(),
        vatFils: number2(),
        netSalesFils: number2(),
        paidRefundsFils: number2(),
        paidRefundsCount: number2(),
        wasteLossFils: number2(),
        wasteCount: number2(),
        shortCashFils: number2(),
        shortCashCount: number2(),
        overCashFils: number2(),
        overCashCount: number2(),
        lossFils: number2(),
        profitFils: number2(),
        bills: number2(),
        voidCount: number2(),
        voidTotalFils: number2(),
        cancelledCount: number2(),
        cancelledTotalFils: number2(),
        pendingRefundsFils: number2(),
        pendingRefundsCount: number2()
      })),
      details: object({
        paidRefunds: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          billNo: number2(),
          amountFils: number2(),
          reason: string2(),
          refundDate: string2(),
          paidDate: string2(),
          status: string2()
        })),
        pendingRefunds: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          billNo: number2(),
          amountFils: number2(),
          reason: string2(),
          refundDate: string2(),
          paidDate: string2(),
          status: string2()
        })),
        waste: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          itemName: string2(),
          quantityMilli: number2(),
          unit: string2(),
          reason: string2(),
          lossFils: number2(),
          wasteDate: string2()
        })),
        shortCash: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          workerName: string2(),
          countedFils: number2(),
          expectedFils: number2(),
          amountFils: number2(),
          reason: string2(),
          createdAt: string2()
        })),
        overCash: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          workerName: string2(),
          countedFils: number2(),
          expectedFils: number2(),
          amountFils: number2(),
          reason: string2(),
          createdAt: string2()
        })),
        voidBills: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          billNo: number2(),
          totalFils: number2(),
          payment: string2(),
          orderType: string2(),
          reason: string2(),
          items: string2(),
          createdAt: string2()
        })),
        cancelledOrders: array(object({
          id: number2(),
          branchCode: string2(),
          branchName: string2(),
          billNo: number2(),
          totalFils: number2(),
          payment: string2(),
          orderType: string2(),
          reason: string2(),
          items: string2(),
          createdAt: string2()
        }))
      })
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const todayKey = bahrainDayKey(new Date);
      const fromDay = args.period === "today" ? todayKey : args.period === "last7" ? bahrainDayKey(bahrainDayStart(6)) : args.period === "last30" ? bahrainDayKey(bahrainDayStart(29)) : `${todayKey.slice(0, 7)}-01`;
      const inPeriod = (key) => key >= fromDay && key <= todayKey;
      const billRows = await db.select().from(bills);
      const paid = billRows.filter((r) => r.status === "paid" && inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)));
      const voided = billRows.filter((r) => r.status === "void" && inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)));
      const cancelled = billRows.filter((r) => r.status === "cancelled" && inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)));
      const paidRefundRows = (await db.select().from(refunds)).filter((r) => r.status === "paid" && inPeriod(r.paidDate || r.refundDate));
      const wasteRows = (await db.select().from(wasteLog)).filter((w) => inPeriod(w.wasteDate));
      const cashOutRows = (await db.select().from(cashSummaries)).filter((r) => inPeriod(bahrainDayKey(r.createdAt)));
      const pendingRefundRows = (await db.select().from(refunds)).filter((r) => r.status !== "paid");
      const branchList = await loadBranches(ctx);
      const branchNameOf = (code) => branchList.find((b) => b.code === code)?.name ?? code;
      const branches = branchList.map((branch) => {
        const mine = paid.filter((r) => r.branchCode === branch.code);
        const myVoid = voided.filter((r) => r.branchCode === branch.code);
        const salesFils = mine.reduce((s, r) => s + r.totalFils, 0);
        const vatFils = mine.reduce((s, r) => s + r.vatFils, 0);
        const netSalesFils = salesFils - vatFils;
        const myPaidRefunds = paidRefundRows.filter((r) => r.branchCode === branch.code);
        const paidRefundsFils = myPaidRefunds.reduce((s, r) => s + r.amountFils, 0);
        const myWaste = wasteRows.filter((w) => w.branchCode === branch.code);
        const wasteLossFils = myWaste.reduce((s, w) => s + w.lossFils, 0);
        const myCashOuts = cashOutRows.filter((r) => r.branchCode === branch.code);
        const shortRows = myCashOuts.filter((r) => r.differenceFils < 0);
        const overRows = myCashOuts.filter((r) => r.differenceFils > 0);
        const shortCashFils = shortRows.reduce((s, r) => s - r.differenceFils, 0);
        const overCashFils = overRows.reduce((s, r) => s + r.differenceFils, 0);
        const lossFils = paidRefundsFils + wasteLossFils + shortCashFils - overCashFils;
        const myCancelled = cancelled.filter((r) => r.branchCode === branch.code);
        const myPendingRefunds = pendingRefundRows.filter((r) => r.branchCode === branch.code);
        return {
          name: branch.name,
          code: branch.code,
          salesFils,
          vatFils,
          netSalesFils,
          paidRefundsFils,
          paidRefundsCount: myPaidRefunds.length,
          wasteLossFils,
          wasteCount: myWaste.length,
          shortCashFils,
          shortCashCount: shortRows.length,
          overCashFils,
          overCashCount: overRows.length,
          lossFils,
          profitFils: netSalesFils - lossFils,
          bills: mine.length,
          voidCount: myVoid.length,
          voidTotalFils: myVoid.reduce((s, r) => s + r.totalFils, 0),
          cancelledCount: myCancelled.length,
          cancelledTotalFils: myCancelled.reduce((s, r) => s + r.totalFils, 0),
          pendingRefundsFils: myPendingRefunds.reduce((s, r) => s + r.amountFils, 0),
          pendingRefundsCount: myPendingRefunds.length
        };
      });
      const sum = (pick) => branches.reduce((s, b) => s + pick(b), 0);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        totalSalesFils: sum((b) => b.salesFils),
        totalVatFils: sum((b) => b.vatFils),
        totalNetSalesFils: sum((b) => b.netSalesFils),
        totalPaidRefundsFils: sum((b) => b.paidRefundsFils),
        totalPaidRefundsCount: sum((b) => b.paidRefundsCount),
        totalWasteLossFils: sum((b) => b.wasteLossFils),
        totalWasteCount: sum((b) => b.wasteCount),
        totalShortCashFils: sum((b) => b.shortCashFils),
        totalShortCashCount: sum((b) => b.shortCashCount),
        totalOverCashFils: sum((b) => b.overCashFils),
        totalOverCashCount: sum((b) => b.overCashCount),
        totalLossFils: sum((b) => b.lossFils),
        totalProfitFils: sum((b) => b.profitFils),
        totalBills: sum((b) => b.bills),
        totalVoidCount: sum((b) => b.voidCount),
        totalVoidTotalFils: sum((b) => b.voidTotalFils),
        totalCancelledCount: sum((b) => b.cancelledCount),
        totalCancelledTotalFils: sum((b) => b.cancelledTotalFils),
        totalPendingRefundsFils: sum((b) => b.pendingRefundsFils),
        totalPendingRefundsCount: sum((b) => b.pendingRefundsCount),
        branches,
        details: await (async () => {
          const lineRows = await db.select().from(billLines);
          const itemsOf = (billId) => lineRows.filter((l) => l.billId === billId).map((l) => `${l.qty} × ${l.name}`).join(", ");
          const refundDetail = (r) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            billNo: r.billNo,
            amountFils: r.amountFils,
            reason: r.reason,
            refundDate: r.refundDate,
            paidDate: r.paidDate,
            status: r.status
          });
          const cashDetail = (r) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            workerName: r.workerName,
            countedFils: r.countedFils,
            expectedFils: r.expectedFils,
            amountFils: Math.abs(r.differenceFils),
            reason: r.managerReason,
            createdAt: r.createdAt.toISOString()
          });
          const billDetail = (r) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            billNo: r.billNo,
            totalFils: r.totalFils,
            payment: r.payment,
            orderType: r.orderType,
            reason: r.voidReason,
            items: itemsOf(r.id),
            createdAt: (r.closedAt ?? r.createdAt).toISOString()
          });
          const newestFirst = (rows) => [...rows].sort((a, b) => b.id - a.id).slice(0, 500);
          return {
            paidRefunds: newestFirst(paidRefundRows).map(refundDetail),
            pendingRefunds: newestFirst(pendingRefundRows).map(refundDetail),
            waste: newestFirst(wasteRows).map((w) => ({
              id: w.id,
              branchCode: w.branchCode,
              branchName: branchNameOf(w.branchCode),
              itemName: w.itemName,
              quantityMilli: w.quantityMilli,
              unit: w.unit,
              reason: w.reason,
              lossFils: w.lossFils,
              wasteDate: w.wasteDate
            })),
            shortCash: newestFirst(cashOutRows.filter((r) => r.differenceFils < 0)).map(cashDetail),
            overCash: newestFirst(cashOutRows.filter((r) => r.differenceFils > 0)).map(cashDetail),
            voidBills: newestFirst(voided).map(billDetail),
            cancelledOrders: newestFirst(cancelled).map(billDetail)
          };
        })()
      };
    }
  }),
  addManagerExpense: defineAction({
    description: "Owner/Manager and Accounts Expenses section (its own separate option — expenses are NOT part of Profit & Loss / Loss, owner rule 2026-12-17): the manager or Accounts adds an expense (rent, salary, supplier) for one of the branches with its name, amount and date. Finance only — branch logins cannot add expenses; the same single expense data shows in Owner/Manager and Accounts, never double counted.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10),
      name: string2().trim().min(1).max(80),
      amountFils: number2().int().positive().max(1e9),
      expenseDate: string2().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the expense date."),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addManagerExpense", args.clientRef);
      if (doneV283)
        return doneV283;
      const branch = (await loadBranches(ctx)).find((b) => b.code === args.branchCode);
      if (!branch)
        throw new Error("Choose a branch for this expense.");
      const [y = 0, m = 0, d = 0] = args.expenseDate.split("-").map(Number);
      const check = new Date(Date.UTC(y, m - 1, d));
      if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
        throw new Error("Pick a real expense date.");
      }
      requireNotFutureDayKey(args.expenseDate, "expense");
      const db = ctx.db();
      const inserted = await db.insert(managerExpenses).values({
        branchCode: branch.code,
        name: args.name.trim(),
        amountFils: args.amountFils,
        expenseDate: args.expenseDate
      }).returning({ id: managerExpenses.id });
      ctx.invalidateQueries();
      const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerExpense", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  deleteManagerExpense: defineAction({
    description: "Owner/Manager and Accounts Expenses section (separate from Profit & Loss): the manager or Accounts deletes an added expense. Finance only — branch logins cannot delete expenses.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerExpense", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      await db.delete(managerExpenses).where(eq(managerExpenses.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerExpense", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getBranchStaffCheckIn: defineAction({
    description: "Branch Staff Check-In board for today (Bahrain day): the branch staff list from the manager's Staff option, who is Punch In now, who punched out, who has not come in yet, each person's first Punch In, total hours today and late mark, plus manual-name punches. The duty schedule behind the late mark is manager-only and is never sent to the branch. Branch login only, own branch only.",
    request: object({
      branchCode: string2().trim().min(1).max(10),
      token: string2().trim().min(1).max(200)
    }),
    response: object({
      date: string2(),
      branchCode: string2(),
      branchName: string2(),
      summary: object({
        inside: number2(),
        outside: number2(),
        notIn: number2(),
        late: number2(),
        totalStaff: number2()
      }),
      people: array(staffPersonDaySchema)
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const now = new Date;
      const date = bahrainDayKey(now);
      const graceMin = await loadStaffLateGraceMin(ctx);
      const staffRows = await db.select().from(staff).where(eq(staff.branchCode, branch.code)).orderBy(asc(staff.name));
      const punchRows = await loadStaffPunchesAround(ctx, date, branch.code);
      const byPerson = punchesByPerson(punchRows);
      const people = staffRows.map((r) => staffPersonDay({
        staffId: r.id,
        name: r.name,
        position: r.position,
        branchCode: r.branchCode,
        branchName: branch.name,
        manual: false,
        dutyStart: r.dutyStart,
        dutyEnd: r.dutyEnd
      }, byPerson.get(`staff:${r.id}`) ?? [], date, graceMin, now));
      for (const [key, rows] of byPerson) {
        if (!key.startsWith("manual:"))
          continue;
        const first = rows[0];
        if (!first)
          continue;
        const person = staffPersonDay({
          staffId: 0,
          name: first.staffName,
          position: "",
          branchCode: branch.code,
          branchName: branch.name,
          manual: true,
          dutyStart: "",
          dutyEnd: ""
        }, rows, date, graceMin, now);
        if (person.punchStatus !== "not_in")
          people.push(person);
      }
      const rank = { in: 0, out: 1, not_in: 2 };
      people.sort((a, b) => rank[a.punchStatus] - rank[b.punchStatus] || a.name.localeCompare(b.name));
      return {
        date,
        branchCode: branch.code,
        branchName: branch.name,
        summary: {
          inside: people.filter((x) => x.punchStatus === "in").length,
          outside: people.filter((x) => x.punchStatus === "out").length,
          notIn: people.filter((x) => x.punchStatus === "not_in").length,
          late: people.filter((x) => x.late).length,
          totalStaff: staffRows.length
        },
        people: people.map(branchPersonDay)
      };
    }
  }),
  punchStaff: defineAction({
    description: "Branch Staff Check-In Punch In / Punch Out: saves one real punch on the server for a staff member chosen from the branch staff list (staffId) or a manual name typed at the branch (staffId 0). Double Punch In and Punch Out without Punch In are refused with a plain message. Offline punches sync with their real time and never save twice (clientRef). Branch login only, own branch only.",
    request: object({
      branchCode: string2().trim().min(1).max(10),
      token: string2().trim().min(1).max(200),
      staffId: number2().int().min(0).default(0),
      staffName: string2().trim().max(80).default(""),
      action: _enum(["in", "out"]),
      clientRef: string2().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({
      ok: boolean2(),
      duplicate: boolean2(),
      name: string2(),
      action: _enum(["in", "out"]),
      at: string2(),
      message: string2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      if (args.clientRef) {
        const existing = await db.select().from(staffPunches).where(eq(staffPunches.clientRef, args.clientRef)).limit(1);
        const dup = existing[0];
        if (dup) {
          return {
            ok: true,
            duplicate: true,
            name: dup.staffName,
            action: dup.action,
            at: dup.punchedAt.toISOString(),
            message: `${dup.staffName} Punch ${dup.action === "in" ? "In" : "Out"} saved.`
          };
        }
      }
      let name = args.staffName.trim().replace(/\s+/g, " ");
      let staffId = args.staffId;
      if (staffId === 0 && name) {
        const staffRows = await db.select().from(staff).where(eq(staff.branchCode, branch.code));
        const match = staffRows.find((r) => sameRecordName(r.name, name));
        if (match) {
          staffId = match.id;
          name = match.name;
        }
      }
      if (staffId > 0) {
        const rows = await db.select().from(staff).where(eq(staff.id, staffId)).limit(1);
        const member = rows[0];
        if (!member || member.branchCode !== branch.code) {
          throw new Error("This staff member is not in this branch staff list. Choose a name from the list.");
        }
        name = member.name;
      } else if (!name) {
        throw new Error("Choose a staff name first, then tap Punch In.");
      }
      const at = clientDate(args.clientCreatedAt);
      const recent = staffId > 0 ? await db.select().from(staffPunches).where(and(eq(staffPunches.branchCode, branch.code), eq(staffPunches.staffId, staffId))).orderBy(desc(staffPunches.punchedAt)).limit(5) : await db.select().from(staffPunches).where(and(eq(staffPunches.branchCode, branch.code), eq(staffPunches.staffId, 0))).orderBy(desc(staffPunches.punchedAt)).limit(2000);
      const last = recent.find((r) => staffId > 0 ? r.staffId === staffId : sameRecordName(r.staffName, name));
      const openFresh = last?.action === "in" && at.getTime() - last.punchedAt.getTime() <= 24 * 60 * 60 * 1000 && at.getTime() >= last.punchedAt.getTime() - 5 * 60 * 1000;
      const samePunchAlreadySaved = !!args.clientCreatedAt && !!last && last.action === args.action && Math.abs(at.getTime() - last.punchedAt.getTime()) <= 15 * 60 * 1000;
      if (samePunchAlreadySaved && last) {
        return {
          ok: true,
          duplicate: true,
          name,
          action: args.action,
          at: last.punchedAt.toISOString(),
          message: `${name} Punch ${args.action === "in" ? "In" : "Out"} saved.`
        };
      }
      if (args.action === "in" && openFresh && last) {
        throw new Error(`${name} is already Punch In. Punch Out first, then Punch In again.`);
      }
      if (args.action === "out" && !openFresh) {
        throw new Error(`${name} is not Punch In. Punch In first.`);
      }
      await db.insert(staffPunches).values({
        staffId,
        staffName: name,
        branchCode: branch.code,
        action: args.action,
        punchDate: bahrainDayKey(at),
        punchedAt: at,
        clientRef: args.clientRef
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        duplicate: false,
        name,
        action: args.action,
        at: at.toISOString(),
        message: `${name} Punch ${args.action === "in" ? "In" : "Out"} saved.`
      };
    }
  }),
  listManagerStaff: defineAction({
    description: "Owner/Manager OPERATIONS Staff section (manager only, never in a branch login): every staff member the manager added — name, branch, position, phone, monthly salary and duty schedule (duty start / end time, manager-only) — plus total staff count and staff count per branch for all branches.",
    request: object({ ...managerAuth }),
    response: object({
      totalStaff: number2(),
      totalSalaryFils: number2(),
      branchCounts: array(object({ code: string2(), name: string2(), count: number2() })),
      staff: array(object({
        id: number2(),
        name: string2(),
        branchCode: string2(),
        branchName: string2(),
        position: string2(),
        phone: string2(),
        salaryFils: number2(),
        dutyStart: string2(),
        dutyEnd: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const db = ctx.db();
      const rows = await db.select().from(staff).orderBy(asc(staff.name));
      return {
        totalStaff: rows.length,
        totalSalaryFils: rows.reduce((s, r) => s + r.salaryFils, 0),
        branchCounts: allBranches.map((b) => ({
          code: b.code,
          name: b.name,
          count: rows.filter((r) => r.branchCode === b.code).length
        })),
        staff: rows.map((r) => ({
          id: r.id,
          name: r.name,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, allBranches),
          position: r.position,
          phone: r.phone,
          salaryFils: r.salaryFils,
          dutyStart: r.dutyStart,
          dutyEnd: r.dutyEnd
        }))
      };
    }
  }),
  saveManagerStaff: defineAction({
    description: "Owner/Manager OPERATIONS Staff section: adds a staff member (id 0) or edits one — name, branch (one of the 11), position, phone, monthly salary in fils and the manager-only duty schedule (duty start / end time HH:MM, empty = not set; the Staff Check-In late mark counts from the duty start). Manager only.",
    request: object({
      ...managerAuth,
      id: number2().int().min(0).default(0),
      name: string2().trim().min(1, "Write the staff name.").max(80),
      branchCode: string2().trim().min(1).max(10),
      position: string2().trim().max(60).default(""),
      phone: string2().trim().max(30).default(""),
      salaryFils: number2().int().min(0).max(1e9).default(0),
      dutyStart: string2().trim().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Pick the duty start time.").default(""),
      dutyEnd: string2().trim().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Pick the duty end time.").default(""),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerStaff", args.clientRef);
      if (doneV284)
        return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "staff member");
      const db = ctx.db();
      const allStaff = await db.select().from(staff);
      const selfStaff = allStaff.find((r) => r.id === args.id);
      const sameStaff = selfStaff && selfStaff.branchCode === branch.code && sameRecordName(selfStaff.name, args.name) ? undefined : allStaff.find((r) => r.id !== args.id && r.branchCode === branch.code && sameRecordName(r.name, args.name));
      if (sameStaff) {
        throw new Error(`${sameStaff.name} is already in the Lofty ${branch.name} Branch staff list. Edit that person instead — if this is a different person, write the full name so both can be told apart. Nothing was saved.`);
      }
      const values = {
        name: args.name.trim(),
        branchCode: branch.code,
        position: args.position.trim(),
        phone: args.phone.trim(),
        salaryFils: args.salaryFils,
        dutyStart: args.dutyStart.trim(),
        dutyEnd: args.dutyEnd.trim()
      };
      if (args.id > 0) {
        const existing = await db.select().from(staff).where(eq(staff.id, args.id)).limit(1);
        if (!existing[0])
          throw new Error("Staff member not found.");
        await db.update(staff).set(values).where(eq(staff.id, args.id));
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerStaff", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db.insert(staff).values(values).returning({ id: staff.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerStaff", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  deleteManagerStaff: defineAction({
    description: "Owner/Manager OPERATIONS Staff section: deletes a staff member and their staff check-in marks. Manager only.",
    request: object({
      clientRef: clientRefField,
      ...managerAuth,
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerStaff", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      await db.delete(attendance).where(eq(attendance.staffId, args.id));
      await db.delete(staffPunches).where(eq(staffPunches.staffId, args.id));
      await db.delete(staff).where(eq(staff.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerStaff", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getManagerAttendance: defineAction({
    description: "Owner/Manager OPERATIONS Staff Check-In section (manager only): for one Bahrain day, the full professional report — every staff member (from the Staff option) with saved mark (present, absent or late), manager-only duty schedule, real branch Punch In / Punch Out times, who is in and who is out, total hours, late mark counted from that staff member's duty start, missing Punch Out flag and every punch session, plus manual-name punches and the day summary. Staff with no mark yet are not marked.",
    request: object({
      ...managerAuth,
      date: dayKeySchema
    }),
    response: object({
      date: string2(),
      present: number2(),
      absent: number2(),
      late: number2(),
      notMarked: number2(),
      graceMin: number2(),
      punchSummary: object({
        inside: number2(),
        outside: number2(),
        notIn: number2(),
        latePunch: number2(),
        missingOut: number2(),
        totalMinutes: number2()
      }),
      staff: array(object({
        id: number2(),
        name: string2(),
        branchCode: string2(),
        branchName: string2(),
        position: string2(),
        dutyStart: string2(),
        dutyEnd: string2(),
        status: _enum(["present", "absent", "late"]).nullable(),
        punchStatus: _enum(["in", "out", "not_in"]),
        firstInAt: string2().nullable(),
        lastOutAt: string2().nullable(),
        runningSince: string2().nullable(),
        totalMinutes: number2(),
        latePunch: boolean2(),
        lateByMinutes: number2(),
        missingOut: boolean2(),
        sessions: array(object({
          inAt: string2(),
          outAt: string2().nullable(),
          minutes: number2()
        })),
        punches: array(object({
          action: _enum(["in", "out"]),
          at: string2()
        }))
      })),
      manualPeople: array(staffPersonDaySchema)
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const date = requireDayKey(args.date, "staff check-in");
      const db = ctx.db();
      const staffRows = await db.select().from(staff).orderBy(asc(staff.name));
      const marks = await db.select().from(attendance).where(eq(attendance.attDate, date));
      const byStaff = new Map(marks.map((m) => [m.staffId, m.status]));
      const graceMin = await loadStaffLateGraceMin(ctx);
      const now = new Date;
      const punchRows = await loadStaffPunchesAround(ctx, date);
      const byPerson = punchesByPerson(punchRows);
      const staff2 = staffRows.map((r) => {
        const day = staffPersonDay({
          staffId: r.id,
          name: r.name,
          position: r.position,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, allBranches),
          manual: false,
          dutyStart: r.dutyStart,
          dutyEnd: r.dutyEnd
        }, byPerson.get(`staff:${r.id}`) ?? [], date, graceMin, now);
        return {
          id: r.id,
          name: r.name,
          branchCode: r.branchCode,
          branchName: day.branchName,
          position: r.position,
          dutyStart: r.dutyStart,
          dutyEnd: r.dutyEnd,
          status: byStaff.get(r.id) ?? null,
          punchStatus: day.punchStatus,
          firstInAt: day.firstInAt,
          lastOutAt: day.lastOutAt,
          runningSince: day.runningSince,
          totalMinutes: day.totalMinutes,
          latePunch: day.late,
          lateByMinutes: day.lateByMinutes,
          missingOut: day.missingOut,
          sessions: day.sessions,
          punches: day.punches
        };
      });
      const manualPeople = [];
      for (const [key, rows] of byPerson) {
        if (!key.startsWith("manual:"))
          continue;
        const first = rows[0];
        if (!first)
          continue;
        const person = staffPersonDay({
          staffId: 0,
          name: first.staffName,
          position: "",
          branchCode: first.branchCode,
          branchName: branchNameOf(first.branchCode, allBranches),
          manual: true,
          dutyStart: "",
          dutyEnd: ""
        }, rows, date, graceMin, now);
        if (person.punchStatus !== "not_in")
          manualPeople.push(person);
      }
      manualPeople.sort((a, b) => a.name.localeCompare(b.name));
      const everyone = [...staff2, ...manualPeople];
      return {
        date,
        present: staff2.filter((s) => s.status === "present").length,
        absent: staff2.filter((s) => s.status === "absent").length,
        late: staff2.filter((s) => s.status === "late").length,
        notMarked: staff2.filter((s) => s.status === null).length,
        graceMin,
        punchSummary: {
          inside: everyone.filter((x) => x.punchStatus === "in").length,
          outside: everyone.filter((x) => x.punchStatus === "out").length,
          notIn: staff2.filter((x) => x.punchStatus === "not_in").length,
          latePunch: everyone.filter((x) => ("latePunch" in x) ? x.latePunch : x.late).length,
          missingOut: everyone.filter((x) => x.missingOut).length,
          totalMinutes: everyone.reduce((sum, x) => sum + x.totalMinutes, 0)
        },
        staff: staff2,
        manualPeople: manualPeople.map(branchPersonDay)
      };
    }
  }),
  saveManagerAttendance: defineAction({
    description: "Owner/Manager OPERATIONS Staff Check-In section: saves the day's marks — each staff member present, absent or late for the chosen Bahrain day. Saving again for the same day updates the marks. Manager only.",
    request: object({
      ...managerAuth,
      date: dayKeySchema,
      marks: array(object({
        staffId: number2().int().positive(),
        status: _enum(["present", "absent", "late"])
      })).max(500),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), saved: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerAttendance", args.clientRef);
      if (doneV284)
        return doneV284;
      const date = requireNotFutureDayKey(args.date, "staff check-in");
      const db = ctx.db();
      const staffRows = await db.select().from(staff);
      const staffById = new Map(staffRows.map((r) => [r.id, r]));
      const existing = await db.select().from(attendance).where(eq(attendance.attDate, date));
      const existingByStaff = new Map(existing.map((m) => [m.staffId, m]));
      let saved = 0;
      const marksByStaff = new Map;
      for (const mark of args.marks)
        marksByStaff.set(mark.staffId, mark);
      for (const mark of marksByStaff.values()) {
        const member = staffById.get(mark.staffId);
        if (!member)
          continue;
        const row = existingByStaff.get(mark.staffId);
        if (row) {
          await db.update(attendance).set({
            status: mark.status,
            branchCode: member.branchCode,
            updatedAt: new Date
          }).where(eq(attendance.id, row.id));
        } else {
          await db.insert(attendance).values({
            staffId: member.id,
            branchCode: member.branchCode,
            attDate: date,
            status: mark.status
          });
        }
        saved += 1;
      }
      if (marksByStaff.size > 0 && saved === 0) {
        throw new Error("These staff are not in the staff list any more — Staff Check-In was not saved. Refresh and mark again.");
      }
      ctx.invalidateQueries();
      const resultV284 = { ok: true, saved };
      await saveClientRefResult(ctx, "saveManagerAttendance", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  setStaffShiftTimes: defineAction({
    description: "Owner/Manager Staff Check-In late grace (manager only): sets the grace minutes after each staff member's own duty start (set per staff in the Staff option) before a Punch In gets a LATE mark. Saved on the server for every branch; the duty schedule itself never shows in a branch.",
    request: object({
      clientRef: clientRefField,
      ...managerAuth,
      graceMin: number2().int().min(0).max(120),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ ok: boolean2(), graceMin: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "setStaffShiftTimes", args.clientRef);
      if (doneV285)
        return doneV285;
      await saveSetting(ctx, "staffLateGraceMin", String(args.graceMin));
      ctx.invalidateQueries();
      const resultV285 = { ok: true, graceMin: args.graceMin };
      await saveClientRefResult(ctx, "setStaffShiftTimes", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  listManagerStock: defineAction({
    description: "Stock list for Owner/Manager OPERATIONS Stock and the Store Keeper dashboard Stock section (never in a branch login): every stock item per branch — name, branch, quantity, unit (pcs/kg/litre/box), low-stock limit — with a low-stock flag when quantity is at or below the limit, plus the low-stock count. Adding, editing and deleting items stays manager-only. Quantities are milli-units (quantity x 1000).",
    request: object({ ...managerAuth }),
    response: object({
      lowCount: number2(),
      items: array(object({
        id: number2(),
        name: string2(),
        branchCode: string2(),
        branchName: string2(),
        quantityMilli: number2(),
        unit: _enum(["pcs", "kg", "litre", "box"]),
        lowLimitMilli: number2(),
        low: boolean2(),
        catalogId: number2()
      }))
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      await ensureInventoryCatalog(ctx);
      const allBranches = await loadBranches(ctx);
      const db = ctx.db();
      const rows = await db.select().from(stockItems).orderBy(asc(stockItems.branchCode), asc(stockItems.sort), asc(stockItems.name));
      const items2 = rows.map((r) => ({
        id: r.id,
        name: r.name,
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, allBranches),
        quantityMilli: r.quantityMilli,
        unit: r.unit,
        lowLimitMilli: r.lowLimitMilli,
        low: r.lowLimitMilli > 0 && r.quantityMilli <= r.lowLimitMilli,
        catalogId: r.catalogId
      }));
      return { lowCount: items2.filter((i) => i.low).length, items: items2 };
    }
  }),
  saveManagerStock: defineAction({
    description: "Owner/Manager OPERATIONS Stock section: adds a stock item (id 0) or edits one — item name, branch, quantity, unit (pcs/kg/litre/box) and low-stock limit. With allBranches on a new item it becomes a Daily Inventory catalog item in every branch at once (each branch quantity starts as given, normally 0); editing a catalog item changes its name/unit in all branches while quantity and low-stock limit stay that branch's own. Quantity and limit are milli-units (x 1000). Manager only — Store Keeper cannot add, edit or delete items.",
    request: object({
      ...managerAuth,
      id: number2().int().min(0).default(0),
      name: string2().trim().min(1, "Write the stock item name.").max(80),
      branchCode: string2().trim().min(1).max(10),
      quantityMilli: number2().int().min(0).max(1e9).default(0),
      unit: _enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      lowLimitMilli: number2().int().min(0).max(1e9).default(0),
      allBranches: boolean2().default(false),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerStock", args.clientRef);
      if (doneV284)
        return doneV284;
      await ensureInventoryCatalog(ctx);
      const branch = await requireBranchCode(ctx, args.branchCode, "stock item");
      const db = ctx.db();
      {
        const allStock = await db.select().from(stockItems);
        const selfRow = args.id > 0 ? allStock.find((r) => r.id === args.id) : undefined;
        const sameNameUnit = (name, unit) => sameRecordName(name, args.name) && unit === args.unit;
        let clash = false;
        if (selfRow && sameRecordName(selfRow.name, args.name) && selfRow.unit === args.unit && (selfRow.catalogId > 0 || selfRow.branchCode === branch.code)) {
          clash = false;
        } else if (selfRow && selfRow.catalogId > 0) {
          const catalogRows = await db.select().from(inventoryCatalog);
          clash = catalogRows.some((c) => c.id !== selfRow.catalogId && sameNameUnit(c.name, c.unit)) || allStock.some((r) => r.catalogId === 0 && sameNameUnit(r.name, r.unit));
        } else if (args.id === 0 && args.allBranches) {
          const catalogRows = await db.select().from(inventoryCatalog);
          clash = catalogRows.some((c) => sameNameUnit(c.name, c.unit)) || allStock.some((r) => sameNameUnit(r.name, r.unit));
        } else {
          clash = allStock.some((r) => r.id !== args.id && r.branchCode === branch.code && sameNameUnit(r.name, r.unit));
        }
        if (clash) {
          throw new Error(`${args.name.trim()} (${args.unit}) is already in stock. Edit that item instead of adding it again — nothing was saved.`);
        }
      }
      if (args.id > 0) {
        const existing = await db.select().from(stockItems).where(eq(stockItems.id, args.id)).limit(1);
        const row = existing[0];
        if (!row)
          throw new Error("Stock item not found.");
        if (row.catalogId > 0) {
          await db.update(inventoryCatalog).set({ name: args.name.trim(), unit: args.unit, updatedAt: new Date }).where(eq(inventoryCatalog.id, row.catalogId));
          await db.update(stockItems).set({ name: args.name.trim(), unit: args.unit, updatedAt: new Date }).where(eq(stockItems.catalogId, row.catalogId));
          await db.update(stockItems).set({
            quantityMilli: args.quantityMilli,
            lowLimitMilli: args.lowLimitMilli,
            updatedAt: new Date
          }).where(eq(stockItems.id, args.id));
        } else {
          await db.update(stockItems).set({
            name: args.name.trim(),
            branchCode: branch.code,
            quantityMilli: args.quantityMilli,
            unit: args.unit,
            lowLimitMilli: args.lowLimitMilli,
            updatedAt: new Date
          }).where(eq(stockItems.id, args.id));
        }
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
        return resultV284;
      }
      if (args.allBranches) {
        const catalogRows = await db.select().from(inventoryCatalog);
        const sort = catalogRows.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
        const insertedCatalog = await db.insert(inventoryCatalog).values({ name: args.name.trim(), unit: args.unit, sort }).returning({ id: inventoryCatalog.id });
        const catalogId = insertedCatalog[0]?.id ?? 0;
        let firstId = 0;
        for (const b of await loadBranches(ctx)) {
          const inserted = await db.insert(stockItems).values({
            name: args.name.trim(),
            branchCode: b.code,
            quantityMilli: args.quantityMilli,
            unit: args.unit,
            lowLimitMilli: args.lowLimitMilli,
            catalogId,
            sort
          }).returning({ id: stockItems.id });
          if (b.code === branch.code)
            firstId = inserted[0]?.id ?? 0;
        }
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: firstId };
        await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db.insert(stockItems).values({
        name: args.name.trim(),
        branchCode: branch.code,
        quantityMilli: args.quantityMilli,
        unit: args.unit,
        lowLimitMilli: args.lowLimitMilli,
        catalogId: 0,
        sort: 999
      }).returning({ id: stockItems.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  adjustManagerStock: defineAction({
    description: "Stock + / - buttons in Owner/Manager OPERATIONS Stock and the Store Keeper dashboard: changes one stock item's quantity by the given milli-units (never below zero) and returns the new quantity. Owner/Manager or Store Keeper only.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      deltaMilli: number2().int().min(-1e9).max(1e9),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), quantityMilli: number2() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "adjustManagerStock", args.clientRef);
      if (doneV283)
        return doneV283;
      if (args.deltaMilli === 0)
        throw new Error("Quantity change is zero.");
      const db = ctx.db();
      const rows = await db.select().from(stockItems).where(eq(stockItems.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Stock item not found.");
      const updated = await db.update(stockItems).set({
        quantityMilli: sql`MAX(0, quantity_milli + ${args.deltaMilli})`,
        updatedAt: new Date
      }).where(eq(stockItems.id, args.id)).returning({ quantityMilli: stockItems.quantityMilli });
      const quantityMilli = updated[0]?.quantityMilli ?? row.quantityMilli;
      ctx.invalidateQueries();
      const resultV283 = { ok: true, quantityMilli };
      await saveClientRefResult(ctx, "adjustManagerStock", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  addStockReceived: defineAction({
    description: "Stock Received add in Owner/Manager OPERATIONS Stock and the Store Keeper dashboard: adds received stock (milli-units) to one stock item's quantity, and the same amount joins today's Daily Inventory Received for that branch, so the night counting and Used stay right. If today's sheet is already submitted and locked, received cannot be added until the manager reopens it. Owner/Manager or Store Keeper only.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      receivedMilli: number2().int().positive().max(1e9),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), quantityMilli: number2() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addStockReceived", args.clientRef);
      if (doneV283)
        return doneV283;
      const db = ctx.db();
      const rows = await db.select().from(stockItems).where(eq(stockItems.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Stock item not found.");
      const today = bahrainDayKey(new Date);
      const sheet = await findInventorySheet(ctx, row.branchCode, today);
      if (sheet?.status === "submitted") {
        throw new Error("Today's Daily Inventory for this branch is already submitted and locked. Ask the manager to reopen it before adding received stock.");
      }
      const updatedStock = await db.update(stockItems).set({
        quantityMilli: sql`quantity_milli + ${args.receivedMilli}`,
        updatedAt: new Date
      }).where(eq(stockItems.id, args.id)).returning({ quantityMilli: stockItems.quantityMilli });
      const quantityMilli = updatedStock[0]?.quantityMilli ?? row.quantityMilli + args.receivedMilli;
      if (sheet) {
        const lines = await inventorySheetLines(ctx, sheet.id);
        const line = lines.find((l) => l.stockItemId === row.id);
        if (line) {
          const updatedLine = await db.update(dailyInventoryLines).set({
            receivedMilli: sql`received_milli + ${args.receivedMilli}`
          }).where(eq(dailyInventoryLines.id, line.id)).returning({
            receivedMilli: dailyInventoryLines.receivedMilli
          });
          const receivedMilli = updatedLine[0]?.receivedMilli ?? line.receivedMilli + args.receivedMilli;
          const written = savedLineTexts(line).receivedText;
          await db.update(dailyInventoryLines).set({
            receivedText: !written.trim() || pureQuantityMilli(written) !== null ? qtyMilliLabel(receivedMilli) : `${written} + ${qtyMilliLabel(args.receivedMilli)}`
          }).where(eq(dailyInventoryLines.id, line.id));
        } else {
          const branch = await requireBranchCode(ctx, row.branchCode, "stock item");
          const opening = await openingForItem(ctx, branch.code, today, row);
          await db.insert(dailyInventoryLines).values({
            sheetId: sheet.id,
            stockItemId: row.id,
            itemName: row.name,
            unit: row.unit,
            openingMilli: opening.milli,
            openingText: opening.text,
            receivedMilli: args.receivedMilli,
            receivedText: qtyMilliLabel(args.receivedMilli),
            closingMilli: null
          });
        }
        await db.update(dailyInventorySheets).set({ updatedAt: new Date }).where(eq(dailyInventorySheets.id, sheet.id));
      }
      ctx.invalidateQueries();
      const resultV283 = { ok: true, quantityMilli };
      await saveClientRefResult(ctx, "addStockReceived", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  deleteManagerStock: defineAction({
    description: "Owner/Manager OPERATIONS Stock section: deletes a stock item. A Daily Inventory catalog item is deleted from all branches at once (old submitted sheets keep their counted lines); a branch-only item deletes just that row. Manager only.",
    request: object({ ...managerAuth, id: number2().int().positive(), clientRef: clientRefField }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "deleteManagerStock", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const rows = await db.select().from(stockItems).where(eq(stockItems.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Stock item not found.");
      if (row.catalogId > 0) {
        await db.delete(stockItems).where(eq(stockItems.catalogId, row.catalogId));
        await db.delete(inventoryCatalog).where(eq(inventoryCatalog.id, row.catalogId));
      } else {
        await db.delete(stockItems).where(eq(stockItems.id, args.id));
      }
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerStock", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  listManagerSuppliers: defineAction({
    description: "Suppliers list: Owner/Manager OPERATIONS Suppliers section (full control), Accounts dashboard Suppliers section (balance due view only) and Store Keeper dashboard Suppliers section (view only with Call / WhatsApp, balance due hidden) — never in a branch login; adding, editing and deleting suppliers stays manager-only. Every supplier — name, phone, WhatsApp, what they supply, balance due (zero for a Store Keeper token) — plus the total balance due to all suppliers.",
    request: object({ ...managerAuth }),
    response: object({
      totalBalanceDueFils: number2(),
      suppliers: array(object({
        id: number2(),
        name: string2(),
        phone: string2(),
        whatsapp: string2(),
        supplies: string2(),
        balanceDueFils: number2()
      }))
    }),
    async handler(ctx, args) {
      const storeView = await isStoreToken(ctx, args.token);
      if (!storeView)
        await requireFinance(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(suppliers).orderBy(asc(suppliers.name));
      return {
        totalBalanceDueFils: storeView ? 0 : rows.reduce((s, r) => s + r.balanceDueFils, 0),
        suppliers: rows.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone,
          whatsapp: r.whatsapp,
          supplies: r.supplies,
          balanceDueFils: storeView ? 0 : r.balanceDueFils
        }))
      };
    }
  }),
  saveManagerSupplier: defineAction({
    description: "Owner/Manager OPERATIONS Suppliers section: adds a supplier (id 0) or edits one — name, phone, WhatsApp, what they supply and balance due in fils. Manager only.",
    request: object({
      ...managerAuth,
      id: number2().int().min(0).default(0),
      name: string2().trim().min(1, "Write the supplier name.").max(80),
      phone: string2().trim().max(30).default(""),
      whatsapp: string2().trim().max(30).default(""),
      supplies: string2().trim().max(160).default(""),
      balanceDueFils: number2().int().min(0).max(1e9).default(0),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerSupplier", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const allSuppliers = await db.select().from(suppliers);
      const selfSupplier = allSuppliers.find((r) => r.id === args.id);
      const sameSupplier = selfSupplier && sameRecordName(selfSupplier.name, args.name) ? undefined : allSuppliers.find((r) => r.id !== args.id && sameRecordName(r.name, args.name));
      if (sameSupplier) {
        throw new Error(`${sameSupplier.name} is already in the supplier list. Edit that supplier instead of adding it again — nothing was saved.`);
      }
      const values = {
        name: args.name.trim(),
        phone: args.phone.trim(),
        whatsapp: args.whatsapp.trim(),
        supplies: args.supplies.trim(),
        balanceDueFils: args.balanceDueFils
      };
      if (args.id > 0) {
        const existing = await db.select().from(suppliers).where(eq(suppliers.id, args.id)).limit(1);
        if (!existing[0])
          throw new Error("Supplier not found.");
        await db.update(suppliers).set(values).where(eq(suppliers.id, args.id));
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerSupplier", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db.insert(suppliers).values(values).returning({ id: suppliers.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerSupplier", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  deleteManagerSupplier: defineAction({
    description: "Owner/Manager OPERATIONS Suppliers section: deletes a supplier. Manager only.",
    request: object({ clientRef: clientRefField, ...managerAuth, id: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerSupplier", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      await db.delete(suppliers).where(eq(suppliers.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerSupplier", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  listManagerWaste: defineAction({
    description: "Waste Log list for Owner/Manager OPERATIONS Waste Log and the Store Keeper dashboard Waste Log section (never in a branch login): waste entries for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time) — branch, item, quantity, reason, loss, date — plus the period total waste loss. The same loss counts once in Profit. Deleting an entry stays manager-only.",
    request: object({
      ...managerAuth,
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalLossFils: number2(),
      entries: array(object({
        id: number2(),
        branchCode: string2(),
        branchName: string2(),
        itemName: string2(),
        quantityMilli: number2(),
        unit: _enum(["pcs", "kg", "litre", "box"]),
        reason: string2(),
        lossFils: number2(),
        wasteDate: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const db = ctx.db();
      const rows = (await db.select().from(wasteLog)).filter((w) => w.wasteDate >= fromDay && w.wasteDate <= toDay).sort((a, b) => a.wasteDate === b.wasteDate ? b.id - a.id : a.wasteDate < b.wasteDate ? 1 : -1);
      return {
        period: args.period,
        fromDay,
        toDay,
        totalLossFils: rows.reduce((s, w) => s + w.lossFils, 0),
        entries: rows.slice(0, 500).map((w) => ({
          id: w.id,
          branchCode: w.branchCode,
          branchName: branchNameOf(w.branchCode, allBranches),
          itemName: w.itemName,
          quantityMilli: w.quantityMilli,
          unit: w.unit,
          reason: w.reason,
          lossFils: w.lossFils,
          wasteDate: w.wasteDate
        }))
      };
    }
  }),
  addManagerWaste: defineAction({
    description: "Waste Log add in Owner/Manager OPERATIONS Waste Log and the Store Keeper dashboard: adds a waste entry — branch, item name, quantity, unit, reason, loss amount in fils and date. The loss counts once in that branch's Profit for the period of the date. Owner/Manager or Store Keeper only.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      itemName: string2().trim().min(1, "Write the waste item name.").max(80),
      quantityMilli: number2().int().min(0).max(1e9).default(0),
      unit: _enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      reason: string2().trim().max(200).default(""),
      lossFils: number2().int().min(0).max(1e9).default(0),
      wasteDate: dayKeySchema,
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addManagerWaste", args.clientRef);
      if (doneV283)
        return doneV283;
      const branch = await requireBranchCode(ctx, args.branchCode, "waste entry");
      const wasteDate = requireNotFutureDayKey(args.wasteDate, "waste");
      if (args.quantityMilli <= 0) {
        throw new Error("Waste quantity must be more than 0. Write how much was wasted — nothing was saved.");
      }
      const db = ctx.db();
      const inserted = await db.insert(wasteLog).values({
        branchCode: branch.code,
        itemName: args.itemName.trim(),
        quantityMilli: args.quantityMilli,
        unit: args.unit,
        reason: args.reason.trim(),
        lossFils: args.lossFils,
        wasteDate
      }).returning({ id: wasteLog.id });
      ctx.invalidateQueries();
      const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerWaste", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  deleteManagerWaste: defineAction({
    description: "Owner/Manager OPERATIONS Waste Log section: deletes a waste entry, so its loss stops counting in Profit. Manager only.",
    request: object({ clientRef: clientRefField, ...managerAuth, id: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerWaste", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      await db.delete(wasteLog).where(eq(wasteLog.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerWaste", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getBranchDailyInventory: defineAction({
    description: "Branch Daily Inventory paper form (LOFTY DONUTS CAFE, branch and date filled by themselves, ITEMS NAME | QTY REQUIRED | REMAINING) for today: the branch's Stock items (the 71 paper items in every branch, quantity empty/0 until counted) with Opening (yesterday's closing by itself), Received today, REMAINING (closing) and QTY REQUIRED, Quantities are written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre, 50 pcs) and show exactly as written; Used is Opening + Received - Remaining only when every quantity is a plain number, otherwise a dash. Cash In first and the worker PIN are required; items cannot be added at the branch — the manager adds them in Stock. A submitted sheet comes back as Inventory Sent with an Edit option for this branch.",
    request: object({
      ...branchAuth,
      pin: string2().trim().max(12).default("")
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashIn(ctx, branch);
      if (!await checkWorkerPin(ctx, branch, args.pin)) {
        throw new Error("Worker PIN is wrong. Daily Inventory did not open.");
      }
      return {
        sheet: await buildInventorySheet(ctx, branch, bahrainDayKey(new Date))
      };
    }
  }),
  saveBranchDailyInventory: defineAction({
    description: "Branch Daily Inventory paper form save: Save Draft keeps Received / REMAINING / QTY REQUIRED counting safe during the day; Send Inventory (submit) locks today's sheet, sets every Stock quantity to the REMAINING count's leading number, and the form reaches the Store Keeper and Owner/Manager dashboards with branch and date, print/download in paper shape. After sending, the branch sees Inventory Sent with an Edit option: edit:true saves the same submitted form with changed quantities (same sheet, never a duplicate) and the Store Keeper and Owner/Manager bell gets one Daily Inventory edited notification per real change — a no-change save sends no notification. Cash In and the worker PIN are required server-side; a branch can only edit its own form.",
    request: object({
      ...branchAuth,
      pin: string2().trim().max(12).default(""),
      mode: _enum(["draft", "submit"]),
      edit: boolean2().default(false),
      clientCreatedAt: clientCreatedAtField,
      lines: array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV283 = await storedClientRefResult(ctx, "saveBranchDailyInventory", args.clientRef);
      if (doneV283)
        return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!await checkWorkerPin(ctx, branch, args.pin)) {
        throw new Error("Worker PIN is wrong. Daily Inventory was not saved.");
      }
      const resultV283 = {
        sheet: await saveInventorySheet(ctx, branch, bahrainDayKey(clientDate(args.clientCreatedAt)), args.lines, args.mode, "branch", false, Boolean(args.clientCreatedAt), args.edit)
      };
      await saveClientRefResult(ctx, "saveBranchDailyInventory", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  confirmBranchReceivedInventory: defineAction({
    description: "Branch Received Inventory (the second Daily Inventory option, separate from Send Inventory): the worker confirms stock that actually arrived from the store — item by item, received quantity written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre). Items the branch asked for in QTY REQUIRED are shown first in the branch list to tick or write the received quantity. Confirming adds the quantity to this branch's Stock, joins today's sheet Received (a sent/locked sheet stays as sent; the arrival still saves and Stock updates), and the confirm reaches the Store Keeper and Owner/Manager as its own Received Inventory form with branch, date and time, print/download. Cash In and the worker PIN are required server-side.",
    request: object({
      ...branchAuth,
      pin: string2().trim().max(12).default(""),
      items: array(object({
        stockItemId: number2().int().positive(),
        receivedText: quantityTextSchema.min(1)
      })).min(1).max(200),
      clientCreatedAt: clientCreatedAtField,
      clientRef: clientRefField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV283 = await storedClientRefResult(ctx, "confirmBranchReceivedInventory", args.clientRef);
      if (doneV283)
        return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!await checkWorkerPin(ctx, branch, args.pin)) {
        throw new Error("Worker PIN is wrong. Received Inventory was not confirmed.");
      }
      await ensureInventoryCatalog(ctx);
      const stock = await branchStockItems(ctx, branch.code);
      const byId = new Map(stock.map((i) => [i.id, i]));
      const merged = new Map;
      for (const input of args.items) {
        const item = byId.get(input.stockItemId);
        if (!item) {
          throw new Error("One item in this Received Inventory is not in this branch's Stock. Refresh and try again.");
        }
        const text = input.receivedText.trim();
        const milli = receivedMilliFromText(text);
        if (milli <= 0) {
          throw new Error(`Write received quantity more than 0 for ${item.name}, e.g. 2 box or 10 kg.`);
        }
        const prev = merged.get(item.id);
        if (prev) {
          prev.receivedText = `${prev.receivedText} + ${text}`;
          prev.receivedMilli += milli;
        } else {
          merged.set(item.id, { item, receivedText: text, receivedMilli: milli });
        }
      }
      if (merged.size === 0) {
        throw new Error("Write received quantity for at least one item first.");
      }
      const receivedAt = clientDate(args.clientCreatedAt);
      const today = bahrainDayKey(receivedAt);
      await saveReceivedConfirm(ctx, branch, [...merged.values()], receivedAt);
      ctx.invalidateQueries();
      const resultV283 = { sheet: await buildInventorySheet(ctx, branch, today) };
      await saveClientRefResult(ctx, "confirmBranchReceivedInventory", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  confirmBranchSentInventory: defineAction({
    description: "Branch confirms a Store Keeper Send Inventory arrived: in the branch Received Inventory, stock the store keeper sent (branch, date, time, items, quantity) shows as Sent from Store; one Confirm Received tap marks that send received, adds every quantity to this branch's Stock, joins today's sheet Received (a sent/locked sheet stays as sent) and saves the usual Received Inventory form the Store Keeper and Owner/Manager see. The same send can never be confirmed twice, so stock is never added double. Cash In and the worker PIN are required server-side.",
    request: object({
      clientRef: clientRefField,
      ...branchAuth,
      pin: string2().trim().max(12).default(""),
      dispatchId: number2().int().positive(),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV285 = await storedClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef);
      if (doneV285)
        return doneV285;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!await checkWorkerPin(ctx, branch, args.pin)) {
        throw new Error("Worker PIN is wrong. Sent Inventory was not confirmed.");
      }
      await ensureInventoryCatalog(ctx);
      const db = ctx.db();
      const rows = await db.select().from(sentInventory).where(eq(sentInventory.id, args.dispatchId)).limit(1);
      const dispatch = rows[0];
      if (!dispatch || dispatch.branchCode !== branch.code) {
        throw new Error("This Sent Inventory is not for this branch. Refresh and try again.");
      }
      if (dispatch.status === "received") {
        const resultV285 = {
          sheet: await buildInventorySheet(ctx, branch, bahrainDayKey(new Date))
        };
        await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV285);
        return resultV285;
      }
      const sent = (await listSentInventory(ctx, { branchCode: branch.code })).find((d) => d.id === dispatch.id);
      if (!sent || sent.items.length === 0) {
        throw new Error("This Sent Inventory has no items. Ask the Store Keeper to send it again.");
      }
      const stock = await branchStockItems(ctx, branch.code);
      const merged = new Map;
      for (const sentItem of sent.items) {
        let item = sentItem.catalogId > 0 ? stock.find((i) => i.catalogId === sentItem.catalogId) : stock.find((i) => i.name.trim().toLowerCase() === sentItem.itemName.trim().toLowerCase() && i.unit === sentItem.unit);
        if (!item) {
          const inserted = await db.insert(stockItems).values({
            name: sentItem.itemName,
            branchCode: branch.code,
            quantityMilli: 0,
            unit: sentItem.unit,
            lowLimitMilli: 0,
            catalogId: sentItem.catalogId,
            sort: 999
          }).returning();
          item = inserted[0];
          if (!item) {
            throw new Error(`${sentItem.itemName} could not be added to this branch's Stock. Try again.`);
          }
          stock.push(item);
        }
        const prev = merged.get(item.id);
        if (prev) {
          prev.receivedText = `${prev.receivedText} + ${sentItem.quantityText}`;
          prev.receivedMilli += sentItem.quantityMilli;
        } else {
          merged.set(item.id, {
            item,
            receivedText: sentItem.quantityText,
            receivedMilli: sentItem.quantityMilli
          });
        }
      }
      const claimed = await db.update(sentInventory).set({ status: "received", receivedAt: new Date }).where(and(eq(sentInventory.id, dispatch.id), eq(sentInventory.status, "sent"))).returning({ id: sentInventory.id });
      if (claimed.length === 0) {
        const resultV289 = {
          sheet: await buildInventorySheet(ctx, branch, bahrainDayKey(new Date))
        };
        await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV289);
        return resultV289;
      }
      await saveReceivedConfirm(ctx, branch, [...merged.values()], clientDate(args.clientCreatedAt));
      ctx.invalidateQueries();
      const resultV285 = {
        sheet: await buildInventorySheet(ctx, branch, bahrainDayKey(new Date))
      };
      await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getStoreDailyInventory: defineAction({
    description: "Store Keeper Daily Inventory: today's paper sheet for the chosen branch — the same single sheet the branch worker counts, never a double sheet. Opening, Received, REMAINING, QTY REQUIRED and Used per item, with submitted/locked state. Store Keeper only (the manager uses the Daily Inventory report).",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10)
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      return {
        sheet: await buildInventorySheet(ctx, branch, bahrainDayKey(new Date))
      };
    }
  }),
  saveStoreDailyInventory: defineAction({
    description: "Store Keeper Daily Inventory save: count a branch's sheet and Save Draft, or Send Inventory (submit) to lock it and set Stock quantities to the REMAINING count — the same sheet the branch and Owner/Manager see. A sheet already sent by the branch stays locked until reopened. Store Keeper only.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      mode: _enum(["draft", "submit"]),
      clientCreatedAt: clientCreatedAtField,
      lines: array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveStoreDailyInventory", args.clientRef);
      if (doneV284)
        return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const resultV284 = {
        sheet: await saveInventorySheet(ctx, branch, bahrainDayKey(clientDate(args.clientCreatedAt)), args.lines, args.mode, "store", false, Boolean(args.clientCreatedAt))
      };
      await saveClientRefResult(ctx, "saveStoreDailyInventory", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  getDailyInventoryReport: defineAction({
    description: "Inventory Required forms for Owner/Manager OPERATIONS and Received Inventory forms for Owner/Manager and Accounts (view only; Accounts has no Inventory Required option — owner rule 2026-12-16, that option is branch-only, Owner/Manager report aside): for the chosen date, every branch's full paper sheet exactly as sent (print/download), its Received Inventory confirms with branch, date and time (print/download) — the same forms the Store Keeper sees. Sheet detail: every branch's paper sheet — item, Opening, Received, REMAINING, QTY REQUIRED, Used (most-used items first) — with a clear NOT SUBMITTED badge on branches that have not sent that day's inventory. Accounts can only view/print; editing and reopening stay manager (reopen also Store Keeper) server-side.",
    request: object({
      ...managerAuth,
      date: dayKeySchema,
      branchCode: string2().trim().max(10).default("")
    }),
    response: object({
      date: string2(),
      isToday: boolean2(),
      submittedCount: number2(),
      notSubmittedCount: number2(),
      branches: array(inventorySheetSchema)
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const date = requireDayKey(args.date, "inventory");
      await ensureInventoryCatalog(ctx);
      const allBranches = await loadBranches(ctx);
      const chosen = args.branchCode ? allBranches.filter((b) => b.code === args.branchCode) : allBranches;
      if (args.branchCode && chosen.length === 0) {
        throw new Error("Choose a branch for this inventory report.");
      }
      const branches = await Promise.all(chosen.map(async (branch) => {
        const sheet = await buildInventorySheet(ctx, branch, date, true);
        sheet.lines.sort((a, b) => (b.usedMilli ?? -1) - (a.usedMilli ?? -1));
        return sheet;
      }));
      return {
        date,
        isToday: date === bahrainDayKey(new Date),
        submittedCount: branches.filter((b) => b.status === "submitted").length,
        notSubmittedCount: branches.filter((b) => b.status !== "submitted").length,
        branches
      };
    }
  }),
  getStoreInventoryForms: defineAction({
    description: "Store Keeper Received Inventory and Daily Inventory forms (no Inventory Required option for Store Keeper — owner rule 2026-12-16, that option is branch-only; branch forms show in Daily Inventory, with today's submitted-form count on the Received Inventory button and a 15-second refresh): for the chosen date, every branch's full paper form exactly as the branch sent it (LOFTY DONUTS CAFE, branch, date, ITEMS NAME | QTY REQUIRED | REMAINING, print/download), its Received Inventory confirms (what that branch received, date and time, print/download) and its still-unconfirmed Send Inventory sends — the same forms the Owner/Manager sees. Store Keeper only; the manager uses the Daily Inventory report.",
    request: object({
      ...managerAuth,
      date: dayKeySchema
    }),
    response: object({
      date: string2(),
      isToday: boolean2(),
      submittedCount: number2(),
      notSubmittedCount: number2(),
      branches: array(inventorySheetSchema)
    }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const date = requireDayKey(args.date, "inventory");
      await ensureInventoryCatalog(ctx);
      const branches = await Promise.all((await loadBranches(ctx)).map((branch) => buildInventorySheet(ctx, branch, date, true)));
      return {
        date,
        isToday: date === bahrainDayKey(new Date),
        submittedCount: branches.filter((b) => b.status === "submitted").length,
        notSubmittedCount: branches.filter((b) => b.status !== "submitted").length,
        branches
      };
    }
  }),
  getStoreSentInventory: defineAction({
    description: "Send Inventory history: every send the store keeper saved to a branch on the chosen date — branch, date, exact time, items and quantity as written, and whether the branch has confirmed it received yet (Sent = waiting for the branch to confirm in its Received Inventory; Received = confirmed, with the confirm time). Newest first. Store Keeper sees his Sent History; Accounts and Owner/Manager also view it in their Send Inventory option with print/download so the accountant can see what was sent to each branch — view only, sending stays Store Keeper only.",
    request: object({
      ...managerAuth,
      date: dayKeySchema
    }),
    response: object({
      date: string2(),
      isToday: boolean2(),
      sentCount: number2(),
      receivedCount: number2(),
      dispatches: array(sentInventorySchema)
    }),
    async handler(ctx, args) {
      await requireStoreOrFinance(ctx, args.token);
      const date = requireDayKey(args.date, "Send Inventory");
      const dispatches = await listSentInventory(ctx, { date });
      return {
        date,
        isToday: date === bahrainDayKey(new Date),
        sentCount: dispatches.filter((d) => d.status === "sent").length,
        receivedCount: dispatches.filter((d) => d.status === "received").length,
        dispatches
      };
    }
  }),
  sendStoreInventory: defineAction({
    description: "Store Keeper Send Inventory save (separate Send Inventory option, owner rule 2026-12-17): the store keeper chooses a branch, adds the items and quantity he is sending today (quantity written as text with the full ABC + number keyboard, e.g. 10 kg, 2 box, 5 litre) and saves — branch, items, quantity and the exact date/time are stored in the Send Inventory history, the quantity comes OUT of Store Stock at once (a send bigger than the store quantity is refused, Store Stock never goes below zero; add stock in Store Stock first), and the send shows in that branch's Received Inventory as Sent from Store for the branch to confirm arrival. Store Keeper only.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      items: array(object({
        storeStockItemId: number2().int().positive(),
        quantityText: quantityTextSchema.min(1)
      })).min(1).max(200),
      clientCreatedAt: clientCreatedAtField,
      clientRef: clientRefField
    }),
    response: object({ dispatch: sentInventorySchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "sendStoreInventory", args.clientRef);
      if (doneV283)
        return doneV283;
      const branch = await requireBranchCode(ctx, args.branchCode, "Send Inventory");
      if (!branch.active) {
        throw new Error(`Lofty ${branch.name} Branch is closed — choose an open branch for this Send Inventory. Nothing was sent.`);
      }
      const storeRows = await ensureStoreStock(ctx);
      const byId = new Map(storeRows.map((r) => [r.id, r]));
      const merged = new Map;
      for (const input of args.items) {
        const row = byId.get(input.storeStockItemId);
        if (!row) {
          throw new Error("One item in this Send Inventory is not in Store Stock. Refresh and choose again. Nothing was sent.");
        }
        const text = input.quantityText.trim();
        const milli = receivedMilliFromText(text);
        if (milli <= 0) {
          throw new Error(`Write quantity more than 0 for ${row.name}, e.g. 2 box or 10 kg. Nothing was sent.`);
        }
        const prev = merged.get(row.id);
        if (prev) {
          prev.quantityText = `${prev.quantityText} + ${text}`;
          prev.quantityMilli += milli;
        } else {
          merged.set(row.id, { row, quantityText: text, quantityMilli: milli });
        }
      }
      if (merged.size === 0) {
        throw new Error("Add at least one item with quantity first, then save Send Inventory.");
      }
      for (const { row, quantityMilli } of merged.values()) {
        if (quantityMilli > row.quantityMilli) {
          throw new Error(`Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — ${qtyMilliLabel(quantityMilli)} ${row.unit} cannot be sent to Lofty ${branch.name} Branch. Add stock in Store Stock first (+ Add), then send. Nothing was sent.`);
        }
      }
      const db = ctx.db();
      const taken = [];
      const giveBack = async () => {
        for (const t of taken) {
          const back = await db.update(storeStockItems).set({
            quantityMilli: sql`quantity_milli + ${t.quantityMilli}`,
            updatedAt: new Date
          }).where(eq(storeStockItems.id, t.id)).returning({
            quantityMilli: storeStockItems.quantityMilli,
            unit: storeStockItems.unit
          });
          const backRow = back[0];
          if (backRow)
            await db.update(storeStockItems).set({
              quantityText: `${qtyMilliLabel(backRow.quantityMilli)} ${backRow.unit}`
            }).where(eq(storeStockItems.id, t.id));
        }
      };
      for (const { row, quantityMilli } of merged.values()) {
        const updated = await db.update(storeStockItems).set({
          quantityMilli: sql`quantity_milli - ${quantityMilli}`,
          updatedAt: new Date
        }).where(and(eq(storeStockItems.id, row.id), sql`quantity_milli >= ${quantityMilli}`)).returning({ quantityMilli: storeStockItems.quantityMilli });
        if (updated.length === 0) {
          await giveBack();
          throw new Error(`Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — ${qtyMilliLabel(quantityMilli)} ${row.unit} cannot be sent to Lofty ${branch.name} Branch. Add stock in Store Stock first (+ Add), then send. Nothing was sent.`);
        }
        taken.push({ id: row.id, quantityMilli });
        const leftMilli = updated[0]?.quantityMilli ?? 0;
        await db.update(storeStockItems).set({ quantityText: `${qtyMilliLabel(leftMilli)} ${row.unit}` }).where(eq(storeStockItems.id, row.id));
      }
      const items2 = [...merged.values()].map(({ row, quantityText, quantityMilli }) => ({
        storeStockItemId: row.id,
        catalogId: row.catalogId,
        itemName: row.name,
        unit: row.unit,
        quantityMilli,
        quantityText
      }));
      let dispatchRow;
      try {
        const inserted = await db.insert(sentInventory).values({
          branchCode: branch.code,
          sendDate: bahrainDayKey(clientDate(args.clientCreatedAt)),
          items: JSON.stringify(items2),
          status: "sent",
          createdAt: clientDate(args.clientCreatedAt)
        }).returning();
        dispatchRow = inserted[0];
      } catch {
        await giveBack();
        throw new Error("Send Inventory could not be saved. Try again.");
      }
      if (!dispatchRow) {
        await giveBack();
        throw new Error("Send Inventory could not be saved. Try again.");
      }
      ctx.invalidateQueries();
      const resultV283 = {
        dispatch: {
          id: dispatchRow.id,
          branchCode: branch.code,
          branchName: branch.name,
          date: dispatchRow.sendDate,
          createdAt: dispatchRow.createdAt.toISOString(),
          status: "sent",
          receivedAt: null,
          items: items2
        }
      };
      await saveClientRefResult(ctx, "sendStoreInventory", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  getStoreStock: defineAction({
    description: "Store Stock: how much of each inventory item is lying in the central store — the same 71 paper items, quantity per item written as text with its unit (e.g. 10 kg, 2 box), LOW STOCK warning at or below the item's low limit and OUT OF STOCK at zero. Separate from every branch's Stock. Store Keeper and Owner/Manager (view only) — branch and Accounts logins cannot open it.",
    request: object({ ...managerAuth }),
    response: object({
      items: array(storeStockItemSchema),
      lowCount: number2(),
      outCount: number2()
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const items2 = (await ensureStoreStock(ctx)).map(storeStockItemOut);
      return {
        items: items2,
        lowCount: items2.filter((i) => i.low).length,
        outCount: items2.filter((i) => i.out).length
      };
    }
  }),
  adjustStoreStock: defineAction({
    description: "Store Stock quantity change, Store Keeper only (Owner/Manager views Store Stock, never edits): add when stock arrives in the store, subtract for a manual stock minus (never below zero; the daily branch send with branch/date/time record is the separate Send Inventory option, which also takes quantity out of Store Stock and shows to the branch in Received Inventory), or set the counted quantity and the item's low-stock limit. Quantity is written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre) and shows exactly as written on a set; after add/subtract it shows the new total. This is central store stock only — a branch confirms what it received in its own Received Inventory, including Send Inventory sends waiting there as Sent from Store.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      mode: _enum(["add", "subtract", "set"]),
      quantityText: quantityTextSchema.min(1),
      lowLimitText: quantityTextSchema.optional(),
      clientRef: clientRefField
    }),
    response: object({ item: storeStockItemSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "adjustStoreStock", args.clientRef);
      if (doneV283)
        return doneV283;
      await ensureStoreStock(ctx);
      const db = ctx.db();
      const rows = await db.select().from(storeStockItems).where(eq(storeStockItems.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Store Stock item not found. Refresh and try again.");
      const text = args.quantityText.trim();
      const milli = receivedMilliFromText(text);
      if (args.mode !== "set" && milli <= 0) {
        throw new Error(`Write quantity more than 0 for ${row.name}, e.g. 2 box or 10 kg.`);
      }
      const lowLimitMilli = args.lowLimitText === undefined ? row.lowLimitMilli : receivedMilliFromText(args.lowLimitText.trim());
      let quantityMilli = row.quantityMilli;
      let quantityText = row.quantityText;
      if (args.mode === "set") {
        quantityMilli = milli;
        quantityText = text;
        await db.update(storeStockItems).set({
          quantityMilli,
          quantityText,
          lowLimitMilli,
          updatedAt: new Date
        }).where(eq(storeStockItems.id, row.id));
      } else {
        const updated = await db.update(storeStockItems).set({
          quantityMilli: args.mode === "add" ? sql`quantity_milli + ${milli}` : sql`quantity_milli - ${milli}`,
          lowLimitMilli,
          updatedAt: new Date
        }).where(args.mode === "add" ? eq(storeStockItems.id, row.id) : and(eq(storeStockItems.id, row.id), sql`quantity_milli >= ${milli}`)).returning({ quantityMilli: storeStockItems.quantityMilli });
        if (updated.length === 0) {
          throw new Error(`Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — that much cannot be sent. Check the Store Stock quantity first.`);
        }
        quantityMilli = updated[0]?.quantityMilli ?? row.quantityMilli;
        quantityText = `${qtyMilliLabel(quantityMilli)} ${row.unit}`;
        await db.update(storeStockItems).set({ quantityText }).where(eq(storeStockItems.id, row.id));
      }
      ctx.invalidateQueries();
      const resultV283 = {
        item: storeStockItemOut({
          ...row,
          quantityMilli,
          quantityText,
          lowLimitMilli
        })
      };
      await saveClientRefResult(ctx, "adjustStoreStock", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  addStoreStockItem: defineAction({
    description: "Store Stock Add New Item, Store Keeper only: add a brand-new item to the central store stock with its name, unit (kg, pcs, box or litre), starting quantity written as text (e.g. 10 kg, 2 box; empty starts at 0) and low-stock limit (empty = no low warning). The new item joins the Store Stock list and search at once, and + Add / Sent to Branch / Edit work on it like every other item. A name already in Store Stock is refused so the same item never doubles — search and use the existing one.",
    request: object({
      ...managerAuth,
      name: string2().trim().min(1).max(80),
      unit: _enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      quantityText: quantityTextSchema.default(""),
      lowLimitText: quantityTextSchema.default(""),
      clientRef: clientRefField
    }),
    response: object({ item: storeStockItemSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addStoreStockItem", args.clientRef);
      if (doneV283)
        return doneV283;
      const rows = await ensureStoreStock(ctx);
      const name = args.name.trim().replace(/\s+/g, " ");
      const existing = rows.find((r) => r.name.trim().replace(/\s+/g, " ").toLowerCase() === name.toLowerCase());
      if (existing) {
        throw new Error(`${existing.name} is already in Store Stock — search it above and use + Add on that item. A new item was not added.`);
      }
      const quantityWritten = args.quantityText.trim();
      if (quantityWritten && leadingQuantityMilli(quantityWritten) === null) {
        throw new Error(`Write quantity as a number for ${name}, e.g. 10 ${args.unit} — or leave it empty to start at 0.`);
      }
      const lowWritten = args.lowLimitText.trim();
      if (lowWritten && leadingQuantityMilli(lowWritten) === null) {
        throw new Error(`Write the low-stock limit as a number for ${name}, e.g. 5 ${args.unit} — or leave it empty for no low warning.`);
      }
      const quantityMilli = receivedMilliFromText(quantityWritten);
      const quantityText = !quantityWritten ? "" : pureQuantityMilli(quantityWritten) !== null ? `${qtyMilliLabel(quantityMilli)} ${args.unit}` : quantityWritten;
      const lowLimitMilli = receivedMilliFromText(lowWritten);
      const sort = rows.reduce((max, r) => Math.max(max, r.sort), 0) + 1;
      const db = ctx.db();
      const inserted = await db.insert(storeStockItems).values({
        catalogId: 0,
        name,
        unit: args.unit,
        quantityMilli,
        quantityText,
        lowLimitMilli,
        sort
      }).returning();
      const row = inserted[0];
      if (!row)
        throw new Error("New item could not be saved. Try again.");
      ctx.invalidateQueries();
      const resultV283 = { item: storeStockItemOut(row) };
      await saveClientRefResult(ctx, "addStoreStockItem", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  getPurchaseRequests: defineAction({
    description: "Purchase Required list: stock that has to be bought for the central store — item, quantity written as text with its unit (e.g. 10 kg, 2 box), supplier name and status Pending / Ordered / Received, pending first. Store Keeper and Owner/Manager; branch and Accounts logins cannot open it.",
    request: object({ ...managerAuth }),
    response: object({
      requests: array(purchaseRequestSchema),
      pendingCount: number2(),
      orderedCount: number2()
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(purchaseRequests).orderBy(desc(purchaseRequests.id));
      const rank = { pending: 0, ordered: 1, received: 2 };
      rows.sort((a, b) => rank[a.status] - rank[b.status] || b.id - a.id);
      return {
        requests: rows.map(purchaseRequestOut),
        pendingCount: rows.filter((r) => r.status === "pending").length,
        orderedCount: rows.filter((r) => r.status === "ordered").length
      };
    }
  }),
  addPurchaseRequest: defineAction({
    description: "Purchase Required add, Store Keeper only: stock to buy for the central store — a catalog item or a written new item name, quantity as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre) and supplier name. It starts Pending; Owner/Manager sees it and can change its status.",
    request: object({
      ...managerAuth,
      catalogId: number2().int().min(0).default(0),
      itemName: string2().trim().max(80).default(""),
      unit: _enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      quantityText: quantityTextSchema.min(1),
      supplierName: string2().trim().max(80).default(""),
      clientRef: clientRefField
    }),
    response: object({ request: purchaseRequestSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addPurchaseRequest", args.clientRef);
      if (doneV283)
        return doneV283;
      await ensureInventoryCatalog(ctx);
      const db = ctx.db();
      let catalogId = 0;
      let itemName = args.itemName.trim();
      let unit = args.unit;
      if (args.catalogId > 0) {
        const rows = await db.select().from(inventoryCatalog).where(eq(inventoryCatalog.id, args.catalogId)).limit(1);
        const item = rows[0];
        if (!item) {
          throw new Error("That item is not in the inventory list. Refresh and choose again.");
        }
        catalogId = item.id;
        itemName = item.name;
        unit = item.unit;
      }
      if (!itemName) {
        throw new Error("Choose an item or write the new item name first.");
      }
      const quantityText = args.quantityText.trim();
      const quantityMilli = receivedMilliFromText(quantityText);
      if (quantityMilli <= 0) {
        throw new Error(`Write quantity more than 0 for ${itemName}, e.g. 2 box or 10 kg.`);
      }
      const inserted = await db.insert(purchaseRequests).values({
        catalogId,
        itemName,
        unit,
        quantityText,
        quantityMilli,
        supplierName: args.supplierName.trim(),
        status: "pending"
      }).returning();
      const row = inserted[0];
      if (!row)
        throw new Error("Purchase Required could not be saved. Try again.");
      ctx.invalidateQueries();
      const resultV283 = { request: purchaseRequestOut(row) };
      await saveClientRefResult(ctx, "addPurchaseRequest", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  setPurchaseStatus: defineAction({
    description: "Purchase Required status change — Store Keeper or Owner/Manager (approve/order): Pending -> Ordered -> Received. Marking Received adds the quantity to Store Stock by itself (a written new item joins Store Stock as its own row) and Received is final, so stock is never added twice.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      status: _enum(["pending", "ordered", "received"]),
      clientRef: clientRefField
    }),
    response: object({ request: purchaseRequestSchema }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "setPurchaseStatus", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const rows = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Purchase Required item not found. Refresh and try again.");
      if (row.status === "received") {
        const resultV284 = { request: purchaseRequestOut(row) };
        await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV284);
        return resultV284;
      }
      if (args.status === "received") {
        const claimed = await db.update(purchaseRequests).set({ status: "received", receivedAt: new Date, updatedAt: new Date }).where(and(eq(purchaseRequests.id, row.id), ne(purchaseRequests.status, "received"))).returning({ id: purchaseRequests.id });
        if (claimed.length === 0) {
          const fresh = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, row.id)).limit(1);
          const resultV289 = {
            request: purchaseRequestOut(fresh[0] ?? { ...row, status: "received" })
          };
          await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV289);
          return resultV289;
        }
        const storeRows = await ensureStoreStock(ctx);
        const existing = row.catalogId > 0 ? storeRows.find((r) => r.catalogId === row.catalogId) : storeRows.find((r) => r.catalogId === 0 && r.name.trim().toLowerCase() === row.itemName.trim().toLowerCase() && r.unit === row.unit);
        if (existing) {
          const updated = await db.update(storeStockItems).set({
            quantityMilli: sql`quantity_milli + ${row.quantityMilli}`,
            updatedAt: new Date
          }).where(eq(storeStockItems.id, existing.id)).returning({
            quantityMilli: storeStockItems.quantityMilli
          });
          const quantityMilli = updated[0]?.quantityMilli ?? existing.quantityMilli + row.quantityMilli;
          await db.update(storeStockItems).set({
            quantityText: `${qtyMilliLabel(quantityMilli)} ${existing.unit}`
          }).where(eq(storeStockItems.id, existing.id));
        } else {
          await db.insert(storeStockItems).values({
            catalogId: row.catalogId,
            name: row.itemName,
            unit: row.unit,
            quantityMilli: row.quantityMilli,
            quantityText: row.quantityText,
            lowLimitMilli: 0,
            sort: 999
          });
        }
      }
      await db.update(purchaseRequests).set({
        status: args.status,
        receivedAt: args.status === "received" ? new Date : row.receivedAt,
        updatedAt: new Date
      }).where(eq(purchaseRequests.id, row.id));
      ctx.invalidateQueries();
      const resultV284 = {
        request: purchaseRequestOut({
          ...row,
          status: args.status,
          receivedAt: args.status === "received" ? new Date : row.receivedAt
        })
      };
      await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  deletePurchaseRequest: defineAction({
    description: "Purchase Required delete, Store Keeper only: removes a Pending or Ordered purchase line added by mistake. A Received line cannot be deleted because its quantity is already in Store Stock.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "deletePurchaseRequest", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const rows = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Purchase Required item not found. Refresh and try again.");
      if (row.status === "received") {
        throw new Error(`${row.itemName} is already Received — it cannot be deleted.`);
      }
      await db.delete(purchaseRequests).where(eq(purchaseRequests.id, row.id));
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deletePurchaseRequest", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  saveManagerDailyInventory: defineAction({
    description: "Owner/Manager Daily Inventory edit: the manager corrects a branch sheet for a date (Opening, Received, REMAINING, QTY REQUIRED) and saves it as draft or sends it (submit, Stock quantities set to REMAINING). A submitted sheet must be reopened first. Manager only — Accounts view-only and Store Keeper use their own sheet actions.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      date: dayKeySchema,
      mode: _enum(["draft", "submit"]),
      lines: array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerDailyInventory", args.clientRef);
      if (doneV284)
        return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const date = requireNotFutureDayKey(args.date, "inventory");
      const resultV284 = {
        sheet: await saveInventorySheet(ctx, branch, date, args.lines, args.mode, "manager", true)
      };
      await saveClientRefResult(ctx, "saveManagerDailyInventory", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  reopenDailyInventory: defineAction({
    description: "Reopens a sent Daily Inventory sheet so the branch worker or Store Keeper can count and send it again that day. Owner/Manager or Store Keeper only — Accounts and branch logins cannot reopen.",
    request: object({
      ...managerAuth,
      branchCode: string2().trim().min(1).max(10),
      date: dayKeySchema,
      clientRef: clientRefField
    }),
    response: object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "reopenDailyInventory", args.clientRef);
      if (doneV284)
        return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const date = requireDayKey(args.date, "inventory");
      const sheet = await findInventorySheet(ctx, branch.code, date);
      if (!sheet) {
        throw new Error("No Daily Inventory sheet for this branch and date yet.");
      }
      const db = ctx.db();
      await db.update(dailyInventorySheets).set({
        status: "draft",
        submittedBy: "",
        submittedAt: null,
        editedAt: null,
        editCount: 0,
        updatedAt: new Date
      }).where(eq(dailyInventorySheets.id, sheet.id));
      ctx.invalidateQueries();
      const resultV284 = { sheet: await buildInventorySheet(ctx, branch, date) };
      await saveClientRefResult(ctx, "reopenDailyInventory", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  getManagerExpensesReport: defineAction({
    description: "Owner/Manager and Accounts FINANCE Expenses section (finance only, never in a branch login): expenses for Today, the Last 7 Days, the Last 30 Days or This Month — manager-added expenses (rent, salary, supplier) plus branch Cash Out Entry amounts, total expenses and branch-wise totals for all branches. Expenses are their own separate option and are NOT part of Profit & Loss / Loss (owner rule 2026-12-17).",
    request: object({
      ...managerAuth,
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalManagerExpenseFils: number2(),
      totalCashOutEntryFils: number2(),
      totalExpensesFils: number2(),
      branches: array(object({
        code: string2(),
        name: string2(),
        managerExpenseFils: number2(),
        cashOutEntryFils: number2(),
        totalFils: number2(),
        count: number2()
      })),
      expenses: array(object({
        id: number2(),
        branchCode: string2(),
        branchName: string2(),
        name: string2(),
        amountFils: number2(),
        expenseDate: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const inPeriod = (key) => key >= fromDay && key <= toDay;
      const db = ctx.db();
      const expenseRows = (await db.select().from(managerExpenses).orderBy(desc(managerExpenses.id))).filter((e) => inPeriod(e.expenseDate));
      const cashOutEntries = (await db.select().from(cashMovements)).filter((m) => m.kind === "out" && inPeriod(bahrainDayKey(m.createdAt)));
      const branches = (await loadBranches(ctx)).map((branch) => {
        const mine = expenseRows.filter((e) => e.branchCode === branch.code);
        const managerExpenseFils = mine.reduce((s, e) => s + e.amountFils, 0);
        const cashOutEntryFils = cashOutEntries.filter((m) => m.branchCode === branch.code).reduce((s, m) => s + m.amountFils, 0);
        return {
          code: branch.code,
          name: branch.name,
          managerExpenseFils,
          cashOutEntryFils,
          totalFils: managerExpenseFils + cashOutEntryFils,
          count: mine.length
        };
      });
      const sum = (pick) => branches.reduce((s, b) => s + pick(b), 0);
      return {
        period: args.period,
        fromDay,
        toDay,
        totalManagerExpenseFils: sum((b) => b.managerExpenseFils),
        totalCashOutEntryFils: sum((b) => b.cashOutEntryFils),
        totalExpensesFils: sum((b) => b.totalFils),
        branches,
        expenses: expenseRows.slice(0, 500).map((e) => ({
          id: e.id,
          branchCode: e.branchCode,
          branchName: branchNameOf(e.branchCode, allBranches),
          name: e.name,
          amountFils: e.amountFils,
          expenseDate: e.expenseDate
        }))
      };
    }
  }),
  checkManagerRefundBill: defineAction({
    description: "Owner/Manager FINANCE Refunds section: checks a bill number (plain number like 500001, or invoice like LD-RIF-500001) before a refund is added — if the bill is found it returns the bill amount, branch, payment and date, any earlier refunds already on that bill (duplicate warning), how much is already refunded and how much can still be refunded. Manager only.",
    request: object({
      ...managerAuth,
      billQuery: string2().trim().min(1, "Write the bill number.").max(40)
    }),
    response: object({
      found: boolean2(),
      bill: object({
        id: number2(),
        billNo: number2(),
        branchCode: string2(),
        branchName: string2(),
        totalFils: number2(),
        status: string2(),
        payment: string2(),
        orderType: string2(),
        billDate: string2()
      }).nullable(),
      existingRefunds: array(object({
        id: number2(),
        amountFils: number2(),
        status: _enum(["pending", "approved", "paid"]),
        refundDate: string2(),
        reason: string2()
      })),
      refundedTotalFils: number2(),
      remainingFils: number2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const raw = args.billQuery.trim().toUpperCase();
      const codeMatch = raw.match(/LD-([A-Z]{3}\d*)-/);
      const digits = raw.match(/\d+/g);
      const billNo = digits ? Number(digits[digits.length - 1]) : 0;
      const empty = {
        found: false,
        bill: null,
        existingRefunds: [],
        refundedTotalFils: 0,
        remainingFils: 0
      };
      if (!billNo)
        return empty;
      const db = ctx.db();
      const rows = (await db.select().from(bills)).filter((r) => r.billNo === billNo && (!codeMatch || r.branchCode === codeMatch[1]));
      const bill = rows.find((r) => r.status === "paid") ?? rows[0] ?? null;
      if (!bill)
        return empty;
      const existing = (await db.select().from(refunds)).filter((r) => r.billId === bill.id).sort((a, b) => b.id - a.id);
      const refundedTotalFils = existing.reduce((s, r) => s + r.amountFils, 0);
      return {
        found: true,
        bill: {
          id: bill.id,
          billNo: bill.billNo,
          branchCode: bill.branchCode,
          branchName: branchNameOf(bill.branchCode, allBranches),
          totalFils: bill.totalFils,
          status: bill.status,
          payment: bill.payment,
          orderType: bill.orderType,
          billDate: bahrainDayKey(bill.closedAt ?? bill.createdAt)
        },
        existingRefunds: existing.map((r) => ({
          id: r.id,
          amountFils: r.amountFils,
          status: r.status,
          refundDate: r.refundDate,
          reason: r.reason
        })),
        refundedTotalFils,
        remainingFils: Math.max(0, bill.totalFils - refundedTotalFils)
      };
    }
  }),
  addManagerRefund: defineAction({
    description: "Owner/Manager FINANCE Refunds section: adds a refund against a checked paid bill — amount in fils, reason, date and status (pending/approved/paid). The refund can never pass the bill total counting earlier refunds on the same bill. Only paid refunds count in Profit, once. Manager only.",
    request: object({
      ...managerAuth,
      billId: number2().int().positive(),
      amountFils: number2().int().positive().max(1e9),
      reason: string2().trim().min(1, "Write the refund reason.").max(200),
      refundDate: dayKeySchema,
      status: _enum(["pending", "approved", "paid"]).default("pending"),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2(), id: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addManagerRefund", args.clientRef);
      if (doneV283)
        return doneV283;
      const refundDate = requireNotFutureDayKey(args.refundDate, "refund");
      const db = ctx.db();
      const billRows = await db.select().from(bills).where(eq(bills.id, args.billId)).limit(1);
      const bill = billRows[0];
      if (!bill)
        throw new Error("Bill not found. Check the bill number again.");
      if (bill.status !== "paid") {
        throw new Error(`This bill is ${bill.status.toUpperCase()}, not PAID — refund can only be added on a paid bill.`);
      }
      if (refundDate < bahrainDayKey(bill.closedAt ?? bill.createdAt)) {
        throw new Error("Refund date is before this bill's date. Pick the real refund date — nothing was saved.");
      }
      const existing = (await db.select().from(refunds)).filter((r) => r.billId === bill.id);
      const already = existing.reduce((s, r) => s + r.amountFils, 0);
      if (already + args.amountFils > bill.totalFils) {
        throw new Error(already > 0 ? "Refund is more than the bill. Earlier refunds on this bill already cover part of it — refund only the remaining amount or less." : "Refund amount is more than the bill total. Refund cannot pass the bill amount.");
      }
      const inserted = await db.insert(refunds).values({
        billId: bill.id,
        billNo: bill.billNo,
        branchCode: bill.branchCode,
        amountFils: args.amountFils,
        reason: args.reason.trim(),
        status: args.status,
        refundDate,
        paidDate: args.status === "paid" ? bahrainDayKey(new Date) : ""
      }).returning({ id: refunds.id });
      await logSecurityEvent(ctx, {
        kind: "refund_added",
        role: "manager",
        branchCode: bill.branchCode,
        title: "Refund added",
        detail: `Bill ${bill.billNo} · BD ${(args.amountFils / 1000).toFixed(3)} · Status: ${args.status} · Reason: ${args.reason.trim()}`
      });
      ctx.invalidateQueries();
      const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerRefund", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  listManagerRefunds: defineAction({
    description: "Owner/Manager and Accounts FINANCE Refunds section (finance only, never in a branch login): refunds for Today, the Last 7 Days, the Last 30 Days or This Month by refund date — bill number, branch, amount, reason, status — with the period total refunds and the paid refunds total apart (pending and approved apart too).",
    request: object({
      ...managerAuth,
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalRefundsFils: number2(),
      paidRefundsFils: number2(),
      pendingRefundsFils: number2(),
      approvedRefundsFils: number2(),
      refunds: array(object({
        id: number2(),
        billId: number2(),
        billNo: number2(),
        branchCode: string2(),
        branchName: string2(),
        amountFils: number2(),
        reason: string2(),
        status: _enum(["pending", "approved", "paid"]),
        refundDate: string2(),
        paidDate: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const db = ctx.db();
      const rows = (await db.select().from(refunds)).filter((r) => r.refundDate >= fromDay && r.refundDate <= toDay).sort((a, b) => a.refundDate === b.refundDate ? b.id - a.id : a.refundDate < b.refundDate ? 1 : -1);
      const sumStatus = (status) => rows.filter((r) => r.status === status).reduce((s, r) => s + r.amountFils, 0);
      return {
        period: args.period,
        fromDay,
        toDay,
        totalRefundsFils: rows.reduce((s, r) => s + r.amountFils, 0),
        paidRefundsFils: sumStatus("paid"),
        pendingRefundsFils: sumStatus("pending"),
        approvedRefundsFils: sumStatus("approved"),
        refunds: rows.slice(0, 500).map((r) => ({
          id: r.id,
          billId: r.billId,
          billNo: r.billNo,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, allBranches),
          amountFils: r.amountFils,
          reason: r.reason,
          status: r.status,
          refundDate: r.refundDate,
          paidDate: r.paidDate
        }))
      };
    }
  }),
  setManagerRefundStatus: defineAction({
    description: "Owner/Manager and Accounts FINANCE Refunds section: the manager or Accounts changes a refund status — Pending, Approved or Paid. Marking Paid stamps today's Bahrain date and the refund then counts once in Profit; moving it back from Paid removes it from Profit. Finance only — adding and deleting refunds stays manager-only.",
    request: object({
      ...managerAuth,
      id: number2().int().positive(),
      status: _enum(["pending", "approved", "paid"]),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "setManagerRefundStatus", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const rows = await db.select().from(refunds).where(eq(refunds.id, args.id)).limit(1);
      const row = rows[0];
      if (!row)
        throw new Error("Refund not found.");
      await db.update(refunds).set({
        status: args.status,
        paidDate: args.status === "paid" ? row.paidDate || bahrainDayKey(new Date) : "",
        updatedAt: new Date
      }).where(eq(refunds.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "refund_status",
        role: await isManagerToken(ctx, args.token) ? "manager" : "accounts",
        branchCode: row.branchCode,
        title: "Refund status changed",
        detail: `Bill ${row.billNo} · BD ${(row.amountFils / 1000).toFixed(3)} · ${row.status} → ${args.status}`
      });
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "setManagerRefundStatus", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  deleteManagerRefund: defineAction({
    description: "Owner/Manager FINANCE Refunds section: deletes a refund entry (for example added by mistake), so it stops counting anywhere. Manager only.",
    request: object({ clientRef: clientRefField, ...managerAuth, id: number2().int().positive() }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerRefund", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      await db.delete(refunds).where(eq(refunds.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerRefund", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getManagerPaymentsReport: defineAction({
    description: "Owner/Manager and Accounts dashboard Payments section (finance only, never in a branch login): payment received per payment way — the Manager's Payment Methods list (Cash, Card, BenefitPay, Apple Pay, Talabat, Jahez, Keeta and any new method the manager added; On Account and Other are deleted from punching, old bills punched with them still report here) — for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time), with total received, each way's amount, bills count and percentage, plus every branch's own payment breakdown. Only ways money was actually received by are listed; zero ways never show. A bill paid two ways counts each part under its own way (half Cash, half Card). Void, cancelled and running orders never count. Any old On Account pending amount is reported apart.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: _enum(["today", "last7", "last30", "month"]).default("today")
    }),
    response: object({
      generatedAt: string2(),
      period: _enum(["today", "last7", "last30", "month"]),
      fromDay: string2(),
      toDay: string2(),
      totalReceivedFils: number2(),
      totalBills: number2(),
      onAccountPendingFils: number2(),
      onAccountBills: number2(),
      methods: array(object({
        payment: string2(),
        amountFils: number2(),
        bills: number2(),
        pct: number2()
      })),
      branches: array(object({
        name: string2(),
        code: string2(),
        totalFils: number2(),
        bills: number2(),
        methods: array(object({
          payment: string2(),
          amountFils: number2(),
          bills: number2(),
          pct: number2()
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const todayKey = bahrainDayKey(new Date);
      const fromDay = args.period === "today" ? todayKey : args.period === "last7" ? bahrainDayKey(bahrainDayStart(6)) : args.period === "last30" ? bahrainDayKey(bahrainDayStart(29)) : `${todayKey.slice(0, 7)}-01`;
      const rows = await db.select().from(bills);
      const paid = rows.filter((r) => {
        if (r.status !== "paid")
          return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= todayKey;
      });
      const ORDER = [
        "Cash",
        "Card",
        "BenefitPay",
        "Apple Pay",
        "Talabat",
        "Jahez",
        "Keeta",
        "On Account",
        "Other"
      ];
      const summarise = (bills2) => {
        const map = new Map;
        for (const r of bills2) {
          const seen = new Set;
          for (const part of billSplits(r)) {
            const cur = map.get(part.payment) ?? { amountFils: 0, bills: 0 };
            cur.amountFils += part.amountFils;
            if (!seen.has(part.payment)) {
              cur.bills += 1;
              seen.add(part.payment);
            }
            map.set(part.payment, cur);
          }
        }
        const totalFils = bills2.reduce((s, r) => s + r.totalFils, 0);
        const methods = [...map.entries()].filter(([, v]) => v.amountFils > 0).sort((a, b) => {
          const ia = ORDER.indexOf(a[0]);
          const ib = ORDER.indexOf(b[0]);
          return (ia === -1 ? ORDER.length : ia) - (ib === -1 ? ORDER.length : ib);
        }).map(([payment, v]) => ({
          payment,
          amountFils: v.amountFils,
          bills: v.bills,
          pct: totalFils > 0 ? Math.round(v.amountFils / totalFils * 1000) / 10 : 0
        }));
        return { totalFils, methods };
      };
      const all = summarise(paid);
      const onAccount = all.methods.find((m) => m.payment === "On Account");
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        totalReceivedFils: all.totalFils,
        totalBills: paid.length,
        onAccountPendingFils: onAccount?.amountFils ?? 0,
        onAccountBills: onAccount?.bills ?? 0,
        methods: all.methods,
        branches: (await loadBranches(ctx)).map((branch) => {
          const mine = paid.filter((r) => r.branchCode === branch.code);
          const s = summarise(mine);
          return {
            name: branch.name,
            code: branch.code,
            totalFils: s.totalFils,
            bills: mine.length,
            methods: s.methods
          };
        })
      };
    }
  }),
  listManagerBills: defineAction({
    description: "Owner/Manager and Accounts dashboard bills: every bill and order across all branches (or one branch), paid, void, running (open) and cancelled, with a date filter — Today, Last 7 Days, Last 30 Days, This Month or All Days — full item lines and the void/cancel reason, so the manager or Accounts can open, print and download any bill. Bills stay saved for the full month and beyond; the date changing never makes them disappear (owner rule 2026-12-17). Search matches bill number, invoice number, order type or payment way.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().max(10).default(""),
      status: _enum(["all", "paid", "void", "open", "cancelled"]).default("all"),
      scope: _enum(["today", "last7", "last30", "month", "yearly", "all"]).default("last30"),
      search: string2().trim().max(60).default(""),
      limit: number2().int().positive().max(300).default(150)
    }),
    response: object({
      bills: array(object({ ...billSchema.shape, branchName: string2() }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const effectiveAt = (r) => r.closedAt ?? r.createdAt;
      const needle = args.search.trim().toLowerCase();
      const rows = (await db.select().from(bills).orderBy(desc(bills.id))).filter((r) => {
        if (args.branchCode && r.branchCode !== args.branchCode)
          return false;
        if (args.status !== "all" && r.status !== args.status)
          return false;
        if (args.scope !== "all" && r.status !== "open") {
          const { fromDay, toDay } = periodRange(args.scope);
          const key = bahrainDayKey(effectiveAt(r));
          if (key < fromDay || key > toDay)
            return false;
        }
        if (needle) {
          const invoice = `ld-${r.branchCode.toLowerCase()}-${r.billNo}`;
          const hay = `${r.billNo} ${invoice} ${r.orderType} ${r.payment}`.toLowerCase();
          if (!hay.includes(needle))
            return false;
        }
        return true;
      });
      const picked = rows.slice(0, args.limit);
      const allBranches = await loadBranches(ctx);
      const lines = await db.select().from(billLines);
      const byBill = new Map;
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return {
        bills: picked.map((r) => ({
          ...toBill(r, byBill.get(r.id) ?? []),
          branchName: branchNameOf(r.branchCode, allBranches)
        }))
      };
    }
  }),
  listManagerCashSummaries: defineAction({
    description: "Owner/Manager and Accounts dashboard Cash Out Bills: saved Cash Out summary bills across all branches (or one branch), optionally only one period (Today / Last 7 Days / Last 30 Days / This Month, Bahrain days; default all recent), each exactly as it came out with counted / expected / short-over difference, so the manager or Accounts can open, print and download any Cash Out bill. Read only — Accounts cannot perform Cash Out or approve a short/over Cash Out. A short/over Cash Out bill itself carries the SHORT by BD X.XXX / OVER by BD X.XXX line and the branch worker's written Reason / Incident Report (managerReason) under it, so the manager's open, print and download show both, same as the branch receipt. An exact Cash Out bill carries neither. approvedCashOuts (owner order 2026-12-21) are short/over Cash Outs the manager has approved while the branch Finish Cash Out press is still left: their counted / expected / difference, reason and approval time stay listed here (branch filter applies, period filter never hides them) so the data never disappears after manager approval; on Finish the full saved bill replaces the entry.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().max(10).default(""),
      period: _enum(["today", "last7", "last30", "month", "all"]).default("all"),
      limit: number2().int().positive().max(500).default(50)
    }),
    response: object({
      summaries: array(managerCashSummarySchema),
      approvedCashOuts: array(object({
        id: number2(),
        branchCode: string2(),
        branchName: string2(),
        countedFils: number2(),
        expectedFils: number2(),
        differenceFils: number2(),
        reason: string2(),
        reasonOption: string2(),
        requestedAt: string2(),
        approvedAt: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const range = args.period === "all" ? null : periodRange(args.period);
      const rows = await db.select().from(cashSummaries).orderBy(desc(cashSummaries.id)).limit(range ? 2000 : 200);
      const summaries = [];
      for (const row of rows) {
        if (args.branchCode && row.branchCode !== args.branchCode)
          continue;
        if (range) {
          const key = bahrainDayKey(row.createdAt);
          if (key < range.fromDay || key > range.toDay)
            continue;
        }
        try {
          const parsed = cashSummarySchema.safeParse(JSON.parse(row.snapshot));
          if (parsed.success)
            summaries.push({
              ...withDemoSummaryPhone(parsed.data),
              managerReason: row.managerReason,
              reasonOption: row.reasonOption || parsed.data.reasonOption
            });
        } catch {}
        if (summaries.length >= args.limit)
          break;
      }
      const branches = await loadBranches(ctx);
      const approvedRows = await db.select().from(voidApprovals).where(and(eq(voidApprovals.kind, "cashout"), eq(voidApprovals.status, "approved"))).orderBy(desc(voidApprovals.id)).limit(20);
      const approvedCashOuts = approvedRows.filter((r) => !args.branchCode || r.branchCode === args.branchCode).filter((r) => !rows.some((sum) => sum.branchCode === r.branchCode && sum.countedFils === r.countedFils && sum.expectedFils === r.expectedFils && sum.differenceFils === r.differenceFils && sum.createdAt.getTime() >= r.createdAt.getTime() - 10 * 60 * 1000)).map((r) => ({
        id: r.id,
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, branches),
        countedFils: r.countedFils,
        expectedFils: r.expectedFils,
        differenceFils: r.differenceFils,
        reason: r.managerReason,
        reasonOption: r.reasonOption,
        requestedAt: r.createdAt.toISOString(),
        approvedAt: r.updatedAt.toISOString()
      }));
      return { summaries, approvedCashOuts };
    }
  }),
  getManagerCashInDetails: defineAction({
    description: "Owner/Manager and Accounts Cash In Details: daily Cash In per branch from the real saved Cash In records — every branch every day (BD 0.000 when a branch had no Cash In that day), the day total, and each branch's Cash In entries with time, amount, worker name when saved and the denomination count when saved. Period Today / Last 7 Days / Last 30 Days / This Month (Bahrain days), each day separate. Read only for Accounts — branch and Store Keeper logins cannot read it, Accounts cannot perform Cash In, and the branch blind-count rule is unchanged.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalFils: number2(),
      days: array(object({
        date: string2(),
        totalFils: number2(),
        branches: array(object({
          code: string2(),
          name: string2(),
          totalFils: number2(),
          entries: array(object({
            id: number2(),
            createdAt: string2(),
            amountFils: number2(),
            workerName: string2(),
            denominations: array(denominationSchema)
          }))
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const rows = await db.select().from(cashMovements).where(eq(cashMovements.kind, "in")).orderBy(desc(cashMovements.id));
      const dayKeys = [];
      {
        const [y = 1970, m = 1, d = 1] = toDay.split("-").map(Number);
        const cursor = new Date(Date.UTC(y, m - 1, d));
        for (let i = 0;i < 62; i++) {
          const key = cursor.toISOString().slice(0, 10);
          if (key < fromDay)
            break;
          dayKeys.push(key);
          cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
      }
      const workerOf = (reason) => {
        const match = reason.match(/^Cash In\s*—\s*([^·]+)/);
        return match?.[1]?.trim() ?? "";
      };
      const denomsOf = (raw) => {
        try {
          const parsed = array(denominationSchema).safeParse(JSON.parse(raw || "[]"));
          return parsed.success ? parsed.data : [];
        } catch {
          return [];
        }
      };
      let totalFils = 0;
      const days = dayKeys.map((date) => {
        const dayRows = rows.filter((r) => bahrainDayKey(r.createdAt) === date);
        const branchRows = branches.map((branch) => {
          const entries = dayRows.filter((r) => r.branchCode === branch.code).map((r) => ({
            id: r.id,
            createdAt: r.createdAt.toISOString(),
            amountFils: r.amountFils,
            workerName: workerOf(r.reason),
            denominations: denomsOf(r.denominations)
          })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return {
            code: branch.code,
            name: branch.name,
            totalFils: entries.reduce((s, e) => s + e.amountFils, 0),
            entries
          };
        });
        const dayTotal = branchRows.reduce((s, b) => s + b.totalFils, 0);
        totalFils += dayTotal;
        return { date, totalFils: dayTotal, branches: branchRows };
      });
      return { period: args.period, fromDay, toDay, totalFils, days };
    }
  }),
  getManagerCashReceived: defineAction({
    description: "Owner/Manager and Accounts Cash Received: daily cash received per branch from the real saved paid bills — the cash part only (a split Cash + Card bill counts its cash part here), every branch every day (BD 0.000 when a branch received no cash that day), the day total, the all-branches total, and each branch's cash bills with bill number, time and cash amount. Period Today / Last 7 Days / Last 30 Days / This Month (Bahrain days), each day separate. Read only for Accounts — the branch Cash Received tile was removed (owner order 2026-12-18) and branch and Store Keeper logins cannot read this; no record is deleted.",
    request: object({
      token: string2().trim().min(1).max(200),
      period: managerPeriodSchema.default("today")
    }),
    response: object({
      period: managerPeriodSchema,
      fromDay: string2(),
      toDay: string2(),
      totalFils: number2(),
      days: array(object({
        date: string2(),
        totalFils: number2(),
        branches: array(object({
          code: string2(),
          name: string2(),
          totalFils: number2(),
          entries: array(object({
            id: number2(),
            billNo: number2(),
            createdAt: string2(),
            amountFils: number2()
          }))
        }))
      }))
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const rows = await db.select().from(bills);
      const cashBills = rows.filter((r) => r.status === "paid").map((r) => {
        const at = r.closedAt ?? r.createdAt;
        const cashFils = billSplits(r).filter((part) => part.payment === "Cash").reduce((sum, part) => sum + part.amountFils, 0);
        return { row: r, at, day: bahrainDayKey(at), cashFils };
      }).filter((x) => x.cashFils > 0 && x.day >= fromDay && x.day <= toDay);
      const dayKeys = [];
      {
        const [y = 1970, m = 1, d = 1] = toDay.split("-").map(Number);
        const cursor = new Date(Date.UTC(y, m - 1, d));
        for (let i = 0;i < 62; i++) {
          const key = cursor.toISOString().slice(0, 10);
          if (key < fromDay)
            break;
          dayKeys.push(key);
          cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
      }
      let totalFils = 0;
      const days = dayKeys.map((date) => {
        const dayBills = cashBills.filter((x) => x.day === date);
        const branchRows = branches.map((branch) => {
          const entries = dayBills.filter((x) => x.row.branchCode === branch.code).map((x) => ({
            id: x.row.id,
            billNo: x.row.billNo,
            createdAt: x.at.toISOString(),
            amountFils: x.cashFils
          })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return {
            code: branch.code,
            name: branch.name,
            totalFils: entries.reduce((s, e) => s + e.amountFils, 0),
            entries
          };
        });
        const dayTotal = branchRows.reduce((s, b) => s + b.totalFils, 0);
        totalFils += dayTotal;
        return { date, totalFils: dayTotal, branches: branchRows };
      });
      return { period: args.period, fromDay, toDay, totalFils, days };
    }
  }),
  getManagerPrinterSettings: defineAction({
    description: "Owner/Manager and Accounts dashboard: one branch's receipt printer profile (read only) (paper, copies, margins and the rest), so a bill the manager or Accounts prints or downloads comes out on that branch's own printer setup, same as at the branch counter.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10)
    }),
    response: object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const branch = await findBranch(ctx, args.branchCode);
      return { settings: await loadPrinterSettings(ctx, branch) };
    }
  }),
  getManagerBranchAccess: defineAction({
    description: "Owner/Manager section Branch Passwords and Worker PIN: for each branch, its login Gmail and phone number as set by the manager (empty while the demo login is still active), whether a real branch login password is set, and whether a worker PIN is set (otherwise the default 123), plus the shop name. Passwords and PINs themselves are never shown.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      shopName: string2(),
      branches: array(object({
        name: string2(),
        code: string2(),
        realPasswordSet: boolean2(),
        workerPinSet: boolean2(),
        email: string2(),
        phone: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(settings);
      const keys = new Set(rows.map((r) => r.key));
      const byKey = new Map(rows.map((r) => [r.key, r.value]));
      const shop = await loadSettings(ctx);
      return {
        shopName: shop.shopName,
        branches: (await loadBranches(ctx)).map((b) => ({
          name: b.name,
          code: b.code,
          realPasswordSet: keys.has(`branchPw:${b.code}`),
          workerPinSet: keys.has(`workerPin:${b.code}`),
          email: byKey.get(`branchEmail:${b.code}`) ?? "",
          phone: byKey.get(`branchPhone:${b.code}`) ?? ""
        }))
      };
    }
  }),
  setManagerBranchPassword: defineAction({
    description: "Owner/Manager section Branch Passwords: the manager sets or changes any one branch's login Gmail, phone number and password (choose the branch; Gmail or phone number or both, login works with either plus the password). The current manager password is required. A new password is required while the branch is still on its demo login — setting the real login ends the demo and old branch sessions for it; afterwards the new password can be left blank to keep the current one. Branch workers cannot change branch logins.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10),
      currentManagerPassword: string2().min(1, "Enter the current manager password").max(60),
      email: string2().trim().max(120).default(""),
      phone: string2().trim().max(30).default(""),
      newPassword: string2().max(60).default("")
    }),
    response: object({ ok: boolean2(), branchName: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentManagerPassword)) {
        throw new Error("Current manager password is wrong. Branch login was not changed.");
      }
      const branch = await findBranch(ctx, args.branchCode);
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedPasswordHash(ctx, branch);
      if (!stored && !args.newPassword) {
        throw new Error("Set a new branch password with the Gmail / phone number. The demo login then stops.");
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "branch password");
      await saveSetting(ctx, `branchEmail:${branch.code}`, identity.email);
      await saveSetting(ctx, `branchPhone:${branch.code}`, identity.phone);
      if (args.newPassword) {
        const value = await sha256(`lofty-pos:${branch.code}:${args.newPassword}`);
        await saveSetting(ctx, `branchPw:${branch.code}`, value);
        await revokeSessions(ctx, {
          role: "branch",
          branchCode: branch.code
        });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        branchCode: branch.code,
        title: `Lofty ${branch.name} Branch login changed`,
        detail: args.newPassword ? "New branch password set by Owner / Manager." : "Branch Gmail / phone changed by Owner / Manager."
      });
      ctx.invalidateQueries();
      return { ok: true, branchName: branch.name };
    }
  }),
  setManagerWorkerPin: defineAction({
    description: "Owner/Manager section Worker PIN: the manager sets the worker PIN for one chosen branch, or for all branches at once (branchCode ALL). The current manager password is required. Cash In and every punching option then ask for the new PIN. Branch workers cannot change the worker PIN.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10),
      currentManagerPassword: string2().min(1, "Enter the current manager password").max(60),
      newPin: string2().trim().regex(/^[0-9]{4,8}$/, "New PIN must be 4 to 8 digits")
    }),
    response: object({ ok: boolean2(), branchCount: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentManagerPassword)) {
        throw new Error("Current manager password is wrong. Worker PIN was not changed.");
      }
      requireStrongPin(args.newPin);
      const targets = args.branchCode === "ALL" ? await loadBranches(ctx) : [await findBranch(ctx, args.branchCode)];
      const db = ctx.db();
      for (const branch of targets) {
        const value = await workerPinHashV2(branch.code, args.newPin);
        await db.insert(settings).values({ key: `workerPin:${branch.code}`, value }).onConflictDoUpdate({
          target: settings.key,
          set: { value }
        });
      }
      await logSecurityEvent(ctx, {
        kind: "pin_changed",
        role: "manager",
        branchCode: args.branchCode === "ALL" ? "" : args.branchCode,
        title: args.branchCode === "ALL" ? "Worker PIN changed for all branches" : `Worker PIN changed — Lofty ${targets[0]?.name ?? args.branchCode} Branch`,
        detail: "Set by Owner / Manager."
      });
      ctx.invalidateQueries();
      return { ok: true, branchCount: targets.length };
    }
  }),
  saveManagerShopSettings: defineAction({
    description: "Owner/Manager section My Account, Shop Settings: the manager changes the shop name, company name and the receipt note shown at the bottom of receipts, for every branch. VAT stays fixed at 10% included and the VAT ID / TRN stays the demo number 200000000000001 — the original company TRN is never shown or saved. Manager only — Accounts and branch workers cannot change shop settings.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      shopName: string2().trim().min(1, "Shop name is empty").max(60),
      companyName: string2().trim().min(1, "Company name is empty").max(80).default("Lofty Donuts Cafe W.L.L"),
      vatTrn: string2().trim().min(1, "VAT ID / TRN is empty").max(30).default("200000000000001"),
      receiptNote: string2().trim().max(120).default("")
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "saveManagerShopSettings", args.clientRef);
      if (doneV285)
        return doneV285;
      await saveSetting(ctx, "shopName", args.shopName);
      await saveSetting(ctx, "companyName", args.companyName);
      await saveSetting(ctx, "vatTrn", VAT_TRN);
      const db = ctx.db();
      await db.insert(settings).values({ key: "receiptNote", value: args.receiptNote }).onConflictDoUpdate({
        target: settings.key,
        set: { value: args.receiptNote }
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "saveManagerShopSettings", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  addManagerBranch: defineAction({
    description: "Owner/Manager section My Account, Shop Settings, Add New Shop / Branch: the manager adds a new branch with its name, area and address (block, road, building, shop); the branch phone is its demo number (+973 3100 series) by itself — original branch numbers are never shown or saved. The branch code and the next bill series are made by themselves (after 1100001 comes 1200001). The new branch appears in Branch Login, Owner/Manager Branches, VAT, Profit, Payments, Staff, Staff Check-In, Stock and every other branch list, with the same menu on its punching screen and a demo login until the manager sets its real Gmail/phone/password in Branch Passwords. Manager only — Accounts and branch workers cannot add a branch.",
    request: object({
      token: string2().trim().min(1).max(200),
      name: string2().trim().min(1, "Write the branch name").max(60),
      area: string2().trim().max(60).default(""),
      block: string2().trim().max(30).default(""),
      road: string2().trim().max(30).default(""),
      building: string2().trim().max(30).default(""),
      shop: string2().trim().max(30).default(""),
      phone: string2().trim().max(30).default(""),
      clientRef: clientRefField
    }),
    response: object({ branch: branchSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addManagerBranch", args.clientRef);
      if (doneV283)
        return doneV283;
      const branches = await loadBranches(ctx);
      const name = args.name.trim().replace(/\s+/g, " ");
      if (branches.some((b) => sameRecordName(b.name, name))) {
        throw new Error(`A branch named ${name} already exists. Write a different branch name.`);
      }
      const words = name.toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(Boolean);
      let base = (words[0] ?? "").length >= 3 ? (words[0] ?? "NEW").slice(0, 3) : words.map((w) => w[0] ?? "").join("").slice(0, 3);
      if (base.length < 3)
        base = (base + "XXX").slice(0, 3);
      let code = base;
      let suffix = 2;
      while (branches.some((b) => b.code === code)) {
        code = `${base}${suffix}`;
        suffix += 1;
      }
      const billBase = branches.length ? Math.max(...branches.map((b) => b.billBase)) + 1e5 : 100001;
      const addrParts = [
        args.shop.trim() ? `Shop ${args.shop.trim()}` : "",
        args.building.trim() ? `Building ${args.building.trim()}` : "",
        args.road.trim() ? `Road ${args.road.trim()}` : "",
        args.block.trim() ? `Block ${args.block.trim()}` : "",
        args.area.trim()
      ].filter(Boolean);
      const branch = {
        name,
        code,
        billBase,
        addr: addrParts.join(", ") || args.area.trim() || name,
        phone: demoPhoneForBillBase(billBase),
        area: args.area.trim() || name,
        active: true
      };
      await saveBranches(ctx, [...branches, branch]);
      ctx.invalidateQueries();
      const resultV283 = { branch };
      await saveClientRefResult(ctx, "addManagerBranch", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  updateManagerBranch: defineAction({
    description: "Owner/Manager section My Account, Shop Settings: the manager edits one branch's name, area and address (the branch phone stays its demo number — original branch numbers are never shown or saved), and can close (deactivate) or re-open it. A closed branch cannot log in, but its old bills and reports stay in every report. The branch code and bill series never change. Manager only — Accounts and branch workers cannot edit a branch.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10),
      name: string2().trim().min(1, "Write the branch name").max(60),
      area: string2().trim().max(60).default(""),
      addr: string2().trim().max(160).default(""),
      phone: string2().trim().max(30).default(""),
      active: boolean2().default(true)
    }),
    response: object({ branch: branchSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "updateManagerBranch", args.clientRef);
      if (doneV285)
        return doneV285;
      const branches = await loadBranches(ctx);
      const index = branches.findIndex((b) => b.code === args.branchCode);
      const current = branches[index];
      if (!current)
        throw new Error("Branch not found. Choose the branch again.");
      const name = args.name.trim().replace(/\s+/g, " ");
      if (branches.some((b) => b.code !== args.branchCode && sameRecordName(b.name, name))) {
        throw new Error(`A branch named ${name} already exists. Write a different branch name.`);
      }
      const branch = {
        ...current,
        name,
        area: args.area.trim() || name,
        addr: args.addr.trim() || current.addr,
        phone: demoPhoneForBillBase(current.billBase),
        active: args.active
      };
      const next = [...branches];
      next[index] = branch;
      await saveBranches(ctx, next);
      ctx.invalidateQueries();
      const resultV285 = { branch };
      await saveClientRefResult(ctx, "updateManagerBranch", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  deleteManagerBranch: defineAction({
    description: "Owner/Manager section My Account, Shop Settings: the manager deletes a branch only when it has no bills and no Cash Out bills yet. A branch with bills can never be deleted — close (deactivate) it instead, so old bills and reports stay. Manager only — Accounts and branch workers cannot delete a branch.",
    request: object({
      token: string2().trim().min(1).max(200),
      branchCode: string2().trim().min(1).max(10),
      clientRef: clientRefField
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "deleteManagerBranch", args.clientRef);
      if (doneV284)
        return doneV284;
      const branches = await loadBranches(ctx);
      const branch = branches.find((b) => b.code === args.branchCode);
      if (!branch)
        throw new Error("Branch not found. Choose the branch again.");
      const db = ctx.db();
      const branchTables = [
        bills,
        cashSummaries,
        cashMovements,
        managerExpenses,
        staff,
        attendance,
        stockItems,
        wasteLog,
        dailyInventorySheets,
        sentInventory,
        staffPunches,
        voidApprovals,
        additionalOrders,
        inventoryReceipts
      ];
      for (const table of branchTables) {
        const rows = await db.select().from(table).where(eq(table.branchCode, branch.code)).limit(1);
        if (rows.length > 0) {
          throw new Error(`Lofty ${branch.name} Branch has bills or other saved work, so it cannot be deleted. Close the branch instead — old bills and reports will stay.`);
        }
      }
      for (const key of [
        `printer:${branch.code}`,
        `branchTiles:${branch.code}`,
        `branchPw:${branch.code}`,
        `workerPin:${branch.code}`,
        `branchEmail:${branch.code}`,
        `branchPhone:${branch.code}`
      ]) {
        await saveSetting(ctx, key, "");
      }
      await db.delete(authSessions).where(eq(authSessions.branchCode, branch.code));
      await db.delete(branchPresence).where(eq(branchPresence.branchCode, branch.code));
      await saveBranches(ctx, branches.filter((b) => b.code !== branch.code));
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerBranch", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  setManagerLogin: defineAction({
    description: "Owner/Manager section My Account: the manager sets or changes the manager login Gmail, phone number and password (Gmail or phone number or both; login works with either plus the same password). The current manager password is required (the demo password counts while the demo login is active). A new password is required while the demo login is active — setting the real login ends the demo; afterwards the new password can be left blank to keep the current one. Returns a fresh manager session token.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentPassword: string2().min(1, "Enter the current manager password").max(60),
      email: string2().trim().max(120).default(""),
      phone: string2().trim().max(30).default(""),
      newPassword: string2().max(60).default("")
    }),
    response: object({ token: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Manager login was not changed.");
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedManagerPasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error("Set a new manager password with the Gmail / phone number. The demo login then stops.");
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "manager password");
      await saveSetting(ctx, "managerEmail", identity.email);
      await saveSetting(ctx, "managerPhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(`lofty-pos:manager-password:${args.newPassword}`);
        await saveSetting(ctx, "managerPassword", value);
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.newPassword);
      } else if (stored) {
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentPassword);
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager login changed",
        detail: args.newPassword ? "New manager password set. Other devices were logged out." : "Manager Gmail / phone changed."
      });
      ctx.invalidateQueries();
      if (!args.newPassword)
        return { token: args.token };
      const device = (await findAuthSession(ctx, args.token))?.device ?? "";
      await revokeSessions(ctx, { role: "manager" });
      return { token: await createAuthSession(ctx, "manager", "", device) };
    }
  }),
  changeManagerPassword: defineAction({
    description: "Changes the manager password from inside the Owner/Manager dashboard after checking the current manager password (the demo password lofty-manager counts as current until the real one is set, so this also ends the demo); returns a fresh manager session token. The new password is what Void Bill and the Owner/Manager login ask for, and only the owner/manager should know it.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentPassword: string2().min(1, "Enter the current manager password").max(60),
      newPassword: string2().min(1, "Enter the new manager password").max(60)
    }),
    response: object({ token: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Manager password was not changed.");
      }
      requireStrongPassword(args.newPassword, "manager password");
      const db = ctx.db();
      const value = await sha256(`lofty-pos:manager-password:${args.newPassword}`);
      await db.insert(settings).values({ key: "managerPassword", value }).onConflictDoUpdate({
        target: settings.key,
        set: { value }
      });
      await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.newPassword);
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager password changed",
        detail: "Other devices were logged out."
      });
      const device = (await findAuthSession(ctx, args.token))?.device ?? "";
      await revokeSessions(ctx, { role: "manager" });
      ctx.invalidateQueries();
      return { token: await createAuthSession(ctx, "manager", "", device) };
    }
  }),
  getManagerMenu: defineAction({
    description: "Owner/Manager section Menu: every menu category and item (name, price, category, shown or hidden on punching, the old free-text ingredients if any, and the structured recipe rows — ingredient, quantity per one item and unit, e.g. Coffee 20 g — empty until the manager saves a recipe) for all branches together, so the manager can add a newly launched item, edit prices and recipes, hide or delete items from the Manager section. Ingredients and recipes are management only: branch, Accounts and Store Keeper logins never receive them.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      categories: array(categorySchema),
      items: array(managerItemSchema)
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const cats = await db.select().from(categories).orderBy(asc(categories.sort), asc(categories.id));
      const items2 = await db.select().from(items).orderBy(asc(items.categoryId), asc(items.sort), asc(items.id));
      const recipeRows = await db.select().from(itemIngredients).orderBy(asc(itemIngredients.itemId), asc(itemIngredients.sort), asc(itemIngredients.id));
      const recipeByItem = new Map;
      for (const row of recipeRows) {
        const list = recipeByItem.get(row.itemId) ?? [];
        list.push({
          name: row.name,
          quantityMilli: row.quantityMilli,
          unit: row.unit
        });
        recipeByItem.set(row.itemId, list);
      }
      return {
        categories: cats.map((c) => ({ id: c.id, name: c.name })),
        items: items2.map((i) => ({
          id: i.id,
          categoryId: i.categoryId,
          name: i.name,
          priceFils: i.priceFils,
          active: i.active === 1,
          ingredients: i.ingredients,
          recipe: recipeByItem.get(i.id) ?? []
        }))
      };
    }
  }),
  saveManagerItem: defineAction({
    description: "Owner/Manager section Menu: adds a newly launched item (name and price in fils) or edits an existing item's name, price, category, shown/hidden state and structured recipe (ingredient rows with quantity per one item and unit g/kg/ml/litre/pcs, e.g. Coffee 20 g — management only, never sent to a branch or printed on a bill; saving recipe rows replaces the old recipe and clears the old free-text ingredients, an empty recipe list clears the recipe, and leaving recipe out keeps it unchanged for Hide/Show). The recipe drives the Ingredient Usage report: every settled bill snapshots recipe x quantity sold. It applies to every branch's punching screen at once. A new category name can be given with the item and is created (or reused if it already exists). The same item name twice in one category is refused — edit the existing item instead.",
    request: object({
      token: string2().trim().min(1).max(200),
      id: number2().int().positive().nullable(),
      categoryId: number2().int().positive().nullable(),
      newCategoryName: string2().trim().max(60).default(""),
      name: string2().trim().min(1, "Item name is empty").max(80),
      priceFils: number2().int().min(0).max(1e6),
      active: boolean2(),
      ingredients: string2().trim().max(1000).default(""),
      recipe: array(object({
        name: string2().trim().min(1).max(60),
        quantityMilli: number2().int().min(1).max(1e8),
        unit: recipeUnitSchema
      })).max(30).optional(),
      clientRef: clientRefField
    }),
    response: object({ id: number2(), categoryId: number2().nullable() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "saveManagerItem", args.clientRef);
      if (doneV283)
        return doneV283;
      const db = ctx.db();
      let categoryId = args.categoryId;
      if (args.newCategoryName) {
        const cats = await db.select().from(categories);
        const existing = cats.find((c) => sameRecordName(c.name, args.newCategoryName));
        if (existing) {
          categoryId = existing.id;
        } else {
          const [row] = await db.insert(categories).values({
            name: args.newCategoryName.trim().replace(/\s+/g, " "),
            sort: 999
          }).returning();
          categoryId = row?.id ?? null;
        }
      }
      if (categoryId !== null && !args.newCategoryName) {
        const cats = await db.select().from(categories);
        if (!cats.some((c) => c.id === categoryId)) {
          throw new Error("That category is not in the menu any more. Choose the category again — nothing was saved.");
        }
      }
      const allItems = await db.select().from(items);
      if (args.id && !allItems.some((i) => i.id === args.id)) {
        throw new Error("That menu item is not in the menu any more. Refresh the Menu and try again — nothing was saved.");
      }
      const duplicate = allItems.find((i) => i.id !== args.id && i.categoryId === categoryId && sameRecordName(i.name, args.name));
      if (duplicate) {
        throw new Error(`"${duplicate.name}" is already in the menu in this category. Edit that item instead of adding it again.`);
      }
      const recipe = args.recipe;
      const values = {
        categoryId,
        name: args.name.trim().replace(/\s+/g, " "),
        priceFils: args.priceFils,
        active: args.active ? 1 : 0,
        ingredients: recipe && recipe.length > 0 ? "" : args.ingredients
      };
      let itemId = args.id ?? 0;
      if (args.id) {
        await db.update(items).set(values).where(eq(items.id, args.id));
      } else {
        const [row] = await db.insert(items).values({ ...values, sort: 999 }).returning();
        itemId = row?.id ?? 0;
      }
      if (recipe && itemId > 0) {
        await db.delete(itemIngredients).where(eq(itemIngredients.itemId, itemId));
        if (recipe.length > 0) {
          await db.insert(itemIngredients).values(recipe.map((row, index) => ({
            itemId,
            name: row.name,
            quantityMilli: row.quantityMilli,
            unit: row.unit,
            sort: index
          })));
        }
      }
      const oldItem = args.id ? allItems.find((i) => i.id === args.id) : undefined;
      await logSecurityEvent(ctx, {
        kind: "menu_item_saved",
        role: "manager",
        title: oldItem ? `Menu item changed — ${args.name}` : `Menu item added — ${args.name}`,
        detail: oldItem ? oldItem.priceFils !== args.priceFils ? `Price BD ${(oldItem.priceFils / 1000).toFixed(3)} → BD ${(args.priceFils / 1000).toFixed(3)}` : `Price BD ${(args.priceFils / 1000).toFixed(3)} · ${args.active ? "Shown" : "Hidden"} on punching` : `Price BD ${(args.priceFils / 1000).toFixed(3)}`
      });
      ctx.invalidateQueries();
      const resultV283 = { id: itemId, categoryId };
      await saveClientRefResult(ctx, "saveManagerItem", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  deleteManagerItem: defineAction({
    description: "Owner/Manager section Menu: deletes a menu item permanently from every branch's punching screen; old bills keep the item name and price they were punched with.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerItem", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      const itemRows = await db.select().from(items).where(eq(items.id, args.id)).limit(1);
      await db.delete(itemIngredients).where(eq(itemIngredients.itemId, args.id));
      await db.delete(items).where(eq(items.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "menu_item_deleted",
        role: "manager",
        title: `Menu item deleted — ${itemRows[0]?.name ?? args.id}`,
        detail: itemRows[0] ? `Price was BD ${(itemRows[0].priceFils / 1000).toFixed(3)}` : ""
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerItem", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  saveManagerCategory: defineAction({
    description: "Owner/Manager section Menu: creates a new menu category or renames one, for every branch at once; the same category name twice is refused.",
    request: object({
      token: string2().trim().min(1).max(200),
      id: number2().int().positive().nullable(),
      name: string2().trim().min(1, "Category name is empty").max(60),
      clientRef: clientRefField
    }),
    response: object({ id: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV284 = await storedClientRefResult(ctx, "saveManagerCategory", args.clientRef);
      if (doneV284)
        return doneV284;
      const db = ctx.db();
      const cats = await db.select().from(categories);
      const cleanName = args.name.trim().replace(/\s+/g, " ");
      const duplicate = cats.find((c) => c.id !== args.id && sameRecordName(c.name, args.name));
      if (duplicate) {
        throw new Error(`Category "${duplicate.name}" already exists. Use that category.`);
      }
      if (args.id) {
        if (!cats.some((c) => c.id === args.id)) {
          throw new Error("That category is not in the menu any more. Refresh the Menu and try again — nothing was saved.");
        }
        await db.update(categories).set({ name: cleanName }).where(eq(categories.id, args.id));
        await logSecurityEvent(ctx, {
          kind: "menu_category_saved",
          role: "manager",
          title: `Menu category renamed — ${args.name}`,
          detail: ""
        });
        ctx.invalidateQueries();
        const resultV284 = { id: args.id };
        await saveClientRefResult(ctx, "saveManagerCategory", args.clientRef, resultV284);
        return resultV284;
      }
      const [row] = await db.insert(categories).values({ name: cleanName, sort: 999 }).returning();
      await logSecurityEvent(ctx, {
        kind: "menu_category_saved",
        role: "manager",
        title: `Menu category added — ${args.name}`,
        detail: ""
      });
      ctx.invalidateQueries();
      const resultV284 = { id: row?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerCategory", args.clientRef, resultV284);
      return resultV284;
    }
  }),
  deleteManagerCategory: defineAction({
    description: "Owner/Manager section Menu: deletes a menu category; its items stay in the menu without a category until the manager puts them in one.",
    request: object({
      clientRef: clientRefField,
      token: string2().trim().min(1).max(200),
      id: number2().int().positive()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerCategory", args.clientRef);
      if (doneV285)
        return doneV285;
      const db = ctx.db();
      const catRows = await db.select().from(categories).where(eq(categories.id, args.id)).limit(1);
      await db.update(items).set({ categoryId: null }).where(eq(items.categoryId, args.id));
      await db.delete(categories).where(eq(categories.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "menu_category_deleted",
        role: "manager",
        title: `Menu category deleted — ${catRows[0]?.name ?? args.id}`,
        detail: ""
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerCategory", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getManagerAccount: defineAction({
    description: "Owner/Manager section My Account: the manager's own account data — the login Gmail and phone number as set by the manager (empty while the demo login is still active), whether the real login password is set or the demo login is still active, the Accounts login Gmail and phone number and whether the real Accounts password is set (Accounts Login section; empty while the Accounts demo login is active), whether a separate manager-chosen code is set for Void Bill, Running Order Cancel and Cash Out short/over and the current code that approves each job right now (the separate code when set, otherwise the Manager Code), the saved Settings Alert Email Address for notification email alerts (empty until the manager saves one in My Account; saving the address is the stored work — no email is claimed sent), whether a separate Clear Notifications password is set in My Account and the current password Clear Notifications asks for right now (the separate password when set, otherwise the manager password), the Morning Shift Code, Night Shift Code and Manager Code current values and whether each is still its demo code, and the current Manager / Accounts / Store Keeper login passwords — every current code/password value shown plain at the top of its own My Account screen and in the My Account rows for the manager's ease, demo or own-set alike (owner order 2026-12-19; Owner/Manager only — Branch, Accounts and Store Keeper never receive them). A legacy code set before current values were stored is reset to its demo code / fallback on this call so a real current value always shows, and the reset labels come back in legacyCodesReset, and menu and branch counts. Shop Logout Code: its ON/OFF state and current code (My Account > Shop Logout Code; default OFF = branch Logout direct with no code, ON = branch Logout asks for the code first; only Shop/Branch logout, never Owner/Manager, Accounts or Store Keeper).",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({
      realPasswordSet: boolean2(),
      email: string2(),
      phone: string2(),
      accountsRealPasswordSet: boolean2(),
      accountsEmail: string2(),
      accountsPhone: string2(),
      storeRealPasswordSet: boolean2(),
      storeEmail: string2(),
      storePhone: string2(),
      settingsAlertEmailAddress: string2(),
      clearNotificationsPasswordSet: boolean2(),
      currentClearNotificationsPassword: string2(),
      currentManagerPassword: string2(),
      currentAccountsPassword: string2(),
      currentStorePassword: string2(),
      legacyCodesReset: array(string2()),
      morningShiftCodeDemoActive: boolean2(),
      demoMorningShiftCode: string2(),
      currentMorningShiftCode: string2(),
      nightShiftCodeDemoActive: boolean2(),
      demoNightShiftCode: string2(),
      currentNightShiftCode: string2(),
      managerCodeDemoActive: boolean2(),
      demoManagerCode: string2(),
      currentManagerCode: string2(),
      shopLogoutCodeEnabled: boolean2(),
      shopLogoutCodeDemoActive: boolean2(),
      demoShopLogoutCode: string2(),
      currentShopLogoutCode: string2(),
      voidCodeSet: boolean2(),
      currentVoidCode: string2(),
      cancelCodeSet: boolean2(),
      currentCancelCode: string2(),
      cashoutCodeSet: boolean2(),
      currentCashoutCode: string2(),
      itemCount: number2(),
      activeItemCount: number2(),
      categoryCount: number2(),
      branchCount: number2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const legacyCodesReset = await ensureCurrentCodeValues(ctx);
      const db = ctx.db();
      const items2 = await db.select().from(items);
      const cats = await db.select().from(categories);
      return {
        realPasswordSet: await storedManagerPasswordHash(ctx) !== null,
        email: await storedSetting(ctx, "managerEmail"),
        phone: await storedSetting(ctx, "managerPhone"),
        accountsRealPasswordSet: await storedAccountsPasswordHash(ctx) !== null,
        accountsEmail: await storedSetting(ctx, "accountsEmail"),
        accountsPhone: await storedSetting(ctx, "accountsPhone"),
        storeRealPasswordSet: await storedStorePasswordHash(ctx) !== null,
        storeEmail: await storedSetting(ctx, "storeEmail"),
        storePhone: await storedSetting(ctx, "storePhone"),
        settingsAlertEmailAddress: await storedSetting(ctx, "settingsAlertEmailAddress"),
        clearNotificationsPasswordSet: await storedClearNotificationsPasswordHash(ctx) !== null,
        currentClearNotificationsPassword: await currentClearNotificationsPasswordValue(ctx),
        currentManagerPassword: await currentManagerPasswordValue(ctx),
        currentAccountsPassword: await currentAccountsPasswordValue(ctx),
        currentStorePassword: await currentStorePasswordValue(ctx),
        legacyCodesReset,
        morningShiftCodeDemoActive: await branchCodeDemoActive(ctx, "morning"),
        demoMorningShiftCode: await branchCodeDemoActive(ctx, "morning") ? BRANCH_CODE_DEMO.morning : "",
        currentMorningShiftCode: await currentBranchCodeValue(ctx, "morning"),
        nightShiftCodeDemoActive: await branchCodeDemoActive(ctx, "night"),
        demoNightShiftCode: await branchCodeDemoActive(ctx, "night") ? BRANCH_CODE_DEMO.night : "",
        currentNightShiftCode: await currentBranchCodeValue(ctx, "night"),
        managerCodeDemoActive: await branchCodeDemoActive(ctx, "manager"),
        demoManagerCode: await branchCodeDemoActive(ctx, "manager") ? BRANCH_CODE_DEMO.manager : "",
        currentManagerCode: await currentBranchCodeValue(ctx, "manager"),
        shopLogoutCodeEnabled: await shopLogoutCodeEnabled(ctx),
        shopLogoutCodeDemoActive: await branchCodeDemoActive(ctx, "logout"),
        demoShopLogoutCode: await branchCodeDemoActive(ctx, "logout") ? BRANCH_CODE_DEMO.logout : "",
        currentShopLogoutCode: await currentBranchCodeValue(ctx, "logout"),
        voidCodeSet: await storedApprovalCodeHash(ctx, "void") !== null,
        currentVoidCode: await currentApprovalCodeValue(ctx, "void"),
        cancelCodeSet: await storedApprovalCodeHash(ctx, "cancel") !== null,
        currentCancelCode: await currentApprovalCodeValue(ctx, "cancel"),
        cashoutCodeSet: await storedApprovalCodeHash(ctx, "cashout") !== null,
        currentCashoutCode: await currentApprovalCodeValue(ctx, "cashout"),
        itemCount: items2.length,
        activeItemCount: items2.filter((i) => i.active === 1).length,
        categoryCount: cats.length,
        branchCount: (await loadBranches(ctx)).length
      };
    }
  }),
  setManagerApprovalCode: defineAction({
    description: "Owner/Manager section My Account: the manager chooses the separate code for one approval — Void Bill, Running Order Cancel, or Cash Out short/over — and can set or change it any time. The current manager password is required; from then on that action's approval asks for this code. The current code shows plain in My Account for the manager's ease (owner order 2026-12-19); Branch, Accounts and Store Keeper never receive it.",
    request: object({
      token: string2().trim().min(1).max(200),
      kind: _enum(["void", "cancel", "cashout"]),
      currentPassword: string2().min(1, "Enter the current manager password").max(60),
      newCode: string2().trim().regex(/^[A-Za-z0-9]{4,12}$/, "Code must be 4 to 12 letters or digits, no spaces")
    }),
    response: object({ ok: boolean2(), currentCode: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error(`Current manager password is wrong. ${APPROVAL_KIND_LABELS[args.kind]} code was not changed.`);
      }
      requireStrongCode(args.newCode, `${APPROVAL_KIND_LABELS[args.kind]} code`);
      const db = ctx.db();
      const value = await sha256(`lofty-pos:manager-code:${args.kind}:${args.newCode}`);
      await db.insert(settings).values({ key: `managerCode:${args.kind}`, value }).onConflictDoUpdate({
        target: settings.key,
        set: { value }
      });
      await saveSecuritySetting(ctx, approvalCodeValueKey(args.kind), args.newCode);
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentPassword);
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${APPROVAL_KIND_LABELS[args.kind]} code changed`,
        detail: "Set by Owner / Manager."
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentCode: await currentApprovalCodeValue(ctx, args.kind)
      };
    }
  }),
  clearManagerApprovalCode: defineAction({
    description: "Owner/Manager section My Account: removes the separate code the manager chose for one approval (Void Bill, Running Order Cancel, or Cash Out short/over) — the manager can remove it any time, and that approval goes back to asking for the manager password or the manager code, which then shows as the current code in My Account. The current manager password is required.",
    request: object({
      token: string2().trim().min(1).max(200),
      kind: _enum(["void", "cancel", "cashout"]),
      currentPassword: string2().min(1, "Enter the current manager password").max(60)
    }),
    response: object({ ok: boolean2(), currentCode: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error(`Current manager password is wrong. ${APPROVAL_KIND_LABELS[args.kind]} code was not removed.`);
      }
      await ensureCurrentCodeValues(ctx);
      const db = ctx.db();
      await db.delete(settings).where(eq(settings.key, `managerCode:${args.kind}`));
      await saveSecuritySetting(ctx, approvalCodeValueKey(args.kind), "");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentPassword);
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${APPROVAL_KIND_LABELS[args.kind]} code removed`,
        detail: "Removed by Owner / Manager."
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentCode: await currentApprovalCodeValue(ctx, args.kind)
      };
    }
  }),
  setClearNotificationsPassword: defineAction({
    description: "Owner/Manager section My Account, Clear Notifications Password: the manager sets or changes the password that Clear Notifications asks for in Manager, Accounts and Store Keeper alike. The current manager password is required; from then on only this password clears notifications (the manager password no longer does). The current password shows plain in My Account for the manager's ease (owner order 2026-12-19). Branch, Accounts and Store Keeper cannot see or change it.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentPassword: string2().min(1, "Enter the current manager password").max(60),
      newPassword: string2().trim().min(1, "Enter the new Clear Notifications password").max(60)
    }),
    response: object({ ok: boolean2(), currentPassword: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Clear Notifications password was not changed.");
      }
      requireStrongPassword(args.newPassword, "Clear Notifications password");
      const value = await sha256(`lofty-pos:clear-notifications-password:${args.newPassword}`);
      await saveSetting(ctx, "clearNotificationsPassword", value);
      await saveSecuritySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY, args.newPassword);
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentPassword);
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Clear Notifications password changed",
        detail: "Set by Owner / Manager."
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentPassword: await currentClearNotificationsPasswordValue(ctx)
      };
    }
  }),
  clearClearNotificationsPassword: defineAction({
    description: "Owner/Manager section My Account, Clear Notifications Password: removes the separate Clear Notifications password — Clear Notifications then asks for the manager password again (demo lofty-manager until the real manager login is set). The current manager password is required. Branch, Accounts and Store Keeper cannot see or change it.",
    request: object({
      token: string2().trim().min(1).max(200),
      currentPassword: string2().min(1, "Enter the current manager password").max(60)
    }),
    response: object({ ok: boolean2(), currentPassword: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Clear Notifications password was not removed.");
      }
      await ensureCurrentCodeValues(ctx);
      await saveSetting(ctx, "clearNotificationsPassword", "");
      await saveSecuritySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY, "");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager, args.currentPassword);
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Clear Notifications password removed",
        detail: "Clear Notifications asks for the manager password again."
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentPassword: await currentClearNotificationsPasswordValue(ctx)
      };
    }
  }),
  getSecurityStatus: defineAction({
    description: "Owner/Manager Settings > Security status summary: Login Protection state (wrong attempts allowed, lock minutes, current failed attempts and lock time for the manager login), two-factor authentication ON/OFF, auto-lock setting, last Owner/Manager login time, failed logins today, active sessions count, and which demo logins are still active (manager, Accounts, Store Keeper, branches on demo) so demo credentials are replaced before real branch use. Manager only — Branch, Accounts and Store Keeper are refused.",
    request: object({ ...managerAuth }),
    response: object({
      loginProtection: object({
        maxFailures: number2(),
        lockMinutes: number2(),
        managerFailedAttempts: number2(),
        managerLockedUntil: string2().nullable()
      }),
      twoFactorEnabled: boolean2(),
      autoLockMinutes: number2(),
      lastManagerLoginAt: string2().nullable(),
      failedLoginsToday: number2(),
      activeSessions: number2(),
      demo: object({
        manager: boolean2(),
        accounts: boolean2(),
        store: boolean2(),
        branchesDemo: number2(),
        branchesTotal: number2()
      })
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const attemptRows = await db.select().from(loginAttempts).where(eq(loginAttempts.attemptKey, "manager")).limit(1);
      const attempt = attemptRows[0];
      const now = Date.now();
      const events = await db.select().from(securityEvents).orderBy(desc(securityEvents.id)).limit(500);
      const lastLogin = events.find((e) => e.kind === "login_success" && e.role === "manager");
      const todayStart = bahrainDayStart(0).getTime();
      const sessions = await db.select().from(authSessions);
      const branches = await loadBranches(ctx);
      const settingRows = await db.select().from(settings);
      const settingKeys = new Set(settingRows.map((r) => r.key));
      return {
        loginProtection: {
          maxFailures: LOGIN_MAX_FAILURES,
          lockMinutes: LOGIN_LOCK_MINUTES,
          managerFailedAttempts: attempt?.failures ?? 0,
          managerLockedUntil: attempt?.lockedUntil && attempt.lockedUntil.getTime() > now ? attempt.lockedUntil.toISOString() : null
        },
        twoFactorEnabled: await managerTwoFactorEnabled(ctx),
        autoLockMinutes: await managerAutoLockMinutes(ctx),
        lastManagerLoginAt: lastLogin ? lastLogin.createdAt.toISOString() : null,
        failedLoginsToday: events.filter((e) => e.kind === "login_failed" && e.createdAt.getTime() >= todayStart).length,
        activeSessions: sessions.filter((s) => !s.revokedAt).length,
        demo: {
          manager: await storedManagerPasswordHash(ctx) === null,
          accounts: await storedAccountsPasswordHash(ctx) === null,
          store: await storedStorePasswordHash(ctx) === null,
          branchesDemo: branches.filter((b) => !settingKeys.has(`branchPw:${b.code}`)).length,
          branchesTotal: branches.length
        }
      };
    }
  }),
  listSecurityEvents: defineAction({
    description: "Owner/Manager Settings > Security > Security Events: the audit log, newest first — logins (success, failed, locked), logouts, password/code/PIN changes, Clear Notifications, approvals approved/refused, Void Bill, Running Order Cancel, Cash Out short/over and offline review, refunds, menu changes, two-factor and auto-lock changes, session revoke. Search text and kind filter apply on the server. No role can edit or delete an event. Manager only.",
    request: object({
      ...managerAuth,
      search: string2().trim().max(80).default(""),
      kind: string2().trim().max(40).default("all")
    }),
    response: object({
      events: array(object({
        id: number2(),
        kind: string2(),
        role: string2(),
        branchCode: string2(),
        branchName: string2(),
        title: string2(),
        detail: string2(),
        createdAt: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const branches = await loadBranches(ctx);
      const rows = await db.select().from(securityEvents).orderBy(desc(securityEvents.id)).limit(1000);
      const needle = args.search.toLowerCase();
      const events = rows.filter((e) => args.kind === "all" || e.kind === args.kind).filter((e) => {
        if (!needle)
          return true;
        const branchName = e.branchCode ? branchNameOf(e.branchCode, branches) : "";
        return `${e.title} ${e.detail} ${e.role} ${e.kind} ${branchName}`.toLowerCase().includes(needle);
      }).slice(0, 200).map((e) => ({
        id: e.id,
        kind: e.kind,
        role: e.role,
        branchCode: e.branchCode,
        branchName: e.branchCode ? branchNameOf(e.branchCode, branches) : "",
        title: e.title,
        detail: e.detail,
        createdAt: e.createdAt.toISOString()
      }));
      return { events };
    }
  }),
  listActiveSessions: defineAction({
    description: "Owner/Manager Settings > Security > Active Sessions: every live login session — Owner/Manager, Accounts, Store Keeper and branches — with role, branch, device/browser label from login, login time, last active time and expiry; the caller's own session is marked current. Manager only.",
    request: object({ ...managerAuth }),
    response: object({
      sessions: array(object({
        id: number2(),
        role: string2(),
        roleLabel: string2(),
        branchCode: string2(),
        branchName: string2(),
        device: string2(),
        createdAt: string2(),
        lastSeenAt: string2(),
        expiresAt: string2(),
        current: boolean2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const branches = await loadBranches(ctx);
      const current = await findAuthSession(ctx, args.token);
      const rows = (await db.select().from(authSessions)).filter((s) => !s.revokedAt).sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
      return {
        sessions: rows.map((s) => ({
          id: s.id,
          role: s.role,
          roleLabel: SECURITY_ROLE_LABELS[s.role] ?? s.role,
          branchCode: s.branchCode,
          branchName: s.branchCode ? branchNameOf(s.branchCode, branches) : "",
          device: s.device,
          createdAt: s.createdAt.toISOString(),
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          current: current?.id === s.id
        }))
      };
    }
  }),
  revokeSession: defineAction({
    description: "Owner/Manager Settings > Security > Active Sessions: ends one login session at once — that device must log in again; its token stops working on the server immediately. Manager only.",
    request: object({
      ...managerAuth,
      sessionId: number2().int().positive()
    }),
    response: object({ ok: boolean2(), wasCurrent: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(authSessions).where(eq(authSessions.id, args.sessionId)).limit(1);
      const row = rows[0];
      if (!row || row.revokedAt) {
        throw new Error("This session is already ended.");
      }
      const current = await findAuthSession(ctx, args.token);
      await db.update(authSessions).set({ revokedAt: new Date }).where(eq(authSessions.id, row.id));
      const branches = await loadBranches(ctx);
      await logSecurityEvent(ctx, {
        kind: "session_revoked",
        role: "manager",
        branchCode: row.branchCode,
        title: "Session ended by Owner / Manager",
        detail: `${SECURITY_ROLE_LABELS[row.role] ?? row.role}${row.branchCode ? ` · Lofty ${branchNameOf(row.branchCode, branches)} Branch` : ""}${row.device ? ` · ${row.device}` : ""}`
      });
      ctx.invalidateQueries();
      return { ok: true, wasCurrent: current?.id === row.id };
    }
  }),
  logoutAllDevices: defineAction({
    description: "Owner/Manager Settings > Security > Active Sessions: Logout All Other Devices — every live session except this Owner/Manager device ends at once (branches, Accounts, Store Keeper and other manager devices must log in again). Manager only.",
    request: object({ ...managerAuth }),
    response: object({ ok: boolean2(), revokedCount: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const current = await findAuthSession(ctx, args.token);
      const revokedCount = await revokeSessions(ctx, {
        exceptId: current?.id
      });
      await logSecurityEvent(ctx, {
        kind: "logout_all",
        role: "manager",
        title: "Logout all other devices",
        detail: `${revokedCount} session${revokedCount === 1 ? "" : "s"} ended by Owner / Manager.`
      });
      ctx.invalidateQueries();
      return { ok: true, revokedCount };
    }
  }),
  setSecurityAutoLock: defineAction({
    description: "Owner/Manager Settings > Security > Auto-Lock is locked on Never (owner order 2026-12-20): the Owner/Manager stays logged in until Logout is pressed — no time is ever saved and nobody is put out by time passing, on phone or computer. The current manager password is required to save. Manager only.",
    request: object({
      ...managerAuth,
      minutes: union2([
        literal(0),
        literal(1),
        literal(5),
        literal(15),
        literal(30)
      ]),
      currentPassword: string2().min(1, "Enter the current manager password").max(60)
    }),
    response: object({ ok: boolean2(), autoLockMinutes: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Auto-Lock was not changed.");
      }
      args.minutes;
      await saveSecuritySetting(ctx, "autoLockMinutes", "");
      const current = await findAuthSession(ctx, args.token);
      if (current) {
        const db = ctx.db();
        await db.update(authSessions).set({ lastActiveAt: new Date, lastSeenAt: new Date }).where(eq(authSessions.id, current.id));
      }
      await logSecurityEvent(ctx, {
        kind: "auto_lock_changed",
        role: "manager",
        title: "Auto-Lock changed",
        detail: "Auto-Lock is Never."
      });
      ctx.invalidateQueries();
      return { ok: true, autoLockMinutes: 0 };
    }
  }),
  startManagerTwoFactorSetup: defineAction({
    description: "Owner/Manager Settings > Security > Two-Factor Authentication: starts authenticator-app setup — the current manager password is required; returns the setup secret key and otpauth link to add in Google Authenticator / Microsoft Authenticator / Authy. Nothing turns on until confirmManagerTwoFactor verifies a correct 6-digit code. Manager only.",
    request: object({
      ...managerAuth,
      currentPassword: string2().min(1, "Enter the current manager password").max(60)
    }),
    response: object({ secret: string2(), otpauthUrl: string2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (await managerTwoFactorEnabled(ctx)) {
        throw new Error("Two-factor authentication is already ON. Turn it off first to set it up again.");
      }
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Two-factor setup was not started.");
      }
      const secret = newTotpSecret();
      await saveSecuritySetting(ctx, "totpPendingSecret", secret);
      await saveSecuritySetting(ctx, "totpPendingAt", String(Date.now()));
      return {
        secret,
        otpauthUrl: `otpauth://totp/Lofty%20POS:Owner%20Manager?secret=${secret}&issuer=Lofty%20POS&digits=6&period=30`
      };
    }
  }),
  confirmManagerTwoFactor: defineAction({
    description: "Owner/Manager Settings > Security > Two-Factor Authentication: verifies the 6-digit authenticator code for the pending setup and turns two-factor authentication ON — Owner/Manager login then asks for the code after the password. Other manager devices are logged out. Manager only.",
    request: object({
      ...managerAuth,
      code: string2().trim().min(1, "Enter the 6-digit code").max(10)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const pending = await securitySetting(ctx, "totpPendingSecret");
      const pendingAt = Number(await securitySetting(ctx, "totpPendingAt"));
      if (!pending || Date.now() - pendingAt > 10 * 60 * 1000) {
        throw new Error("Setup time is over. Start two-factor setup again.");
      }
      if (!await verifyTotp(pending, args.code)) {
        throw new Error("Code is wrong. Open your authenticator app and enter the current 6-digit code. Two-factor authentication was not turned on.");
      }
      await saveSecuritySetting(ctx, "totpSecret", pending);
      await saveSecuritySetting(ctx, "totpEnabled", "1");
      await saveSecuritySetting(ctx, "totpPendingSecret", "");
      await saveSecuritySetting(ctx, "totpPendingAt", "");
      const current = await findAuthSession(ctx, args.token);
      await revokeSessions(ctx, {
        role: "manager",
        exceptId: current?.id
      });
      await logSecurityEvent(ctx, {
        kind: "two_factor_on",
        role: "manager",
        title: "Two-factor authentication turned ON",
        detail: "Owner / Manager login now asks for the authenticator code. Other manager devices were logged out."
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  disableManagerTwoFactor: defineAction({
    description: "Owner/Manager Settings > Security > Two-Factor Authentication: turns two-factor authentication OFF — the current manager password AND a correct authenticator code are both required. Manager only.",
    request: object({
      ...managerAuth,
      currentPassword: string2().min(1, "Enter the current manager password").max(60),
      code: string2().trim().min(1, "Enter the 6-digit code").max(10)
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!await managerTwoFactorEnabled(ctx)) {
        throw new Error("Two-factor authentication is already OFF.");
      }
      if (!await checkManagerPassword(ctx, args.currentPassword)) {
        throw new Error("Current manager password is wrong. Two-factor authentication stays ON.");
      }
      const secret = await securitySetting(ctx, "totpSecret");
      if (!await verifyTotp(secret, args.code)) {
        throw new Error("Code is wrong. Two-factor authentication stays ON.");
      }
      await saveSecuritySetting(ctx, "totpSecret", "");
      await saveSecuritySetting(ctx, "totpEnabled", "");
      await saveSecuritySetting(ctx, "totpPendingSecret", "");
      await saveSecuritySetting(ctx, "totpPendingAt", "");
      await logSecurityEvent(ctx, {
        kind: "two_factor_off",
        role: "manager",
        title: "Two-factor authentication turned OFF",
        detail: "Turned off by Owner / Manager with password + code."
      });
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  touchManagerSession: defineAction({
    description: "Owner/Manager auto-lock heartbeat from real user touch (tap/key) on the dashboard: moves the session's last-active time so Auto-Lock counts idle time only. Dashboard polling never calls this. Manager only.",
    request: object({ ...managerAuth }),
    response: object({ ok: boolean2(), autoLockMinutes: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const current = await findAuthSession(ctx, args.token);
      if (current) {
        const db = ctx.db();
        await db.update(authSessions).set({ lastActiveAt: new Date, lastSeenAt: new Date }).where(eq(authSessions.id, current.id));
      }
      return {
        ok: true,
        autoLockMinutes: await managerAutoLockMinutes(ctx)
      };
    }
  }),
  logoutSession: defineAction({
    description: "Ends the caller's own login session on the server (any role) and records the logout in Security Events. The device clears its saved login either way; an unknown or already-ended token still answers ok.",
    request: object({ token: string2().trim().min(1).max(200) }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const session = await findAuthSession(ctx, args.token);
      const db = ctx.db();
      const tokenHash = await sha256(`lofty-session-token:${args.token}`);
      if (session) {
        await db.update(authSessions).set({ revokedAt: new Date }).where(eq(authSessions.tokenHash, tokenHash));
        const role = session.role;
        await logSecurityEvent(ctx, {
          kind: "logout",
          role,
          branchCode: session.branchCode,
          title: `${SECURITY_ROLE_LABELS[role] ?? session.role} logout`,
          detail: session.branchCode ? `Lofty ${branchNameOf(session.branchCode, await loadBranches(ctx))} Branch${session.device ? ` · ${session.device}` : ""}` : session.device
        });
        ctx.invalidateQueries();
      } else {
        const verified = await verifySignedSessionToken(ctx, args.token);
        if (verified && !await sessionTokenRevoked(ctx, args.token)) {
          await insertAuthSessionRow(ctx, args.token, verified.role, verified.branchCode, "");
          await db.update(authSessions).set({ revokedAt: new Date }).where(eq(authSessions.tokenHash, tokenHash));
          ctx.invalidateQueries();
        }
      }
      return { ok: true };
    }
  }),
  getShiftStatus: defineAction({
    description: "Cash In gate for the logged-in branch: whether punching and all options are open (Cash In done for this shift) or locked until Cash In, with the last Cash In amount/time and last Cash Out time. Branch Logout is direct with no password.",
    request: object({ ...branchAuth }),
    response: shiftStatusSchema.extend({
      inventorySheet: inventorySheetSchema.optional()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const shift = await loadShiftStatus(ctx, branch);
      let inventorySheet;
      try {
        inventorySheet = await buildInventorySheet(ctx, branch, bahrainDayKey(new Date));
      } catch {
        inventorySheet = undefined;
      }
      return { ...shift, inventorySheet };
    }
  }),
  addCashMovement: defineAction({
    description: "Records cash put into the drawer (Cash In, counted note by note from BD 20 down to 25 fils; this opens punching and all options for the shift and returns the saved Cash In receipt details — number, exact time, denomination count and total — so the Cash In receipt prints straight away) or cash taken out on an entry, with a reason. A denomination count is totalled on the server. Cash Out entries need Cash In first. Once Cash In is done it stays locked until Cash Out closes the shift — a second Cash In is refused until then.",
    request: object({
      ...branchAuth,
      kind: _enum(["in", "out"]),
      amountFils: number2().int().min(0).max(1e7),
      reason: string2().trim().min(1, "Enter a reason").max(120),
      denominations: array(denominationSchema).max(20).default([]),
      pin: string2().trim().max(12).default(""),
      clientRef: string2().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({
      id: number2(),
      amountFils: number2(),
      reason: string2(),
      createdAt: string2(),
      denominations: array(denominationSchema),
      shift: shiftStatusSchema
    }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef);
      if (args.clientRef) {
        const db0 = ctx.db();
        const existing = await db0.select().from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.clientRef, args.clientRef))).limit(1);
        if (existing[0]) {
          const row = existing[0];
          return {
            id: row.id,
            amountFils: row.amountFils,
            reason: row.reason,
            createdAt: row.createdAt.toISOString(),
            denominations: parseDenominations(row.denominations),
            shift: await loadShiftStatus(ctx, branch)
          };
        }
      }
      const gateOpen = args.kind === "out" ? await cashEntryGate(ctx, branch, args.clientCreatedAt, args.clientRef) : true;
      if (args.kind === "in" && (await loadShiftStatus(ctx, branch)).shiftPending) {
        if (args.clientCreatedAt) {
          const dbDup = ctx.db();
          const countedDup = cleanDenominations(args.denominations);
          const amountDup = countedDup.length ? denominationsTotalFils(countedDup) : args.amountFils;
          const [recentIns, lastOutRows] = await Promise.all([
            dbDup.select().from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(desc(cashMovements.id)).limit(10),
            dbDup.select({ createdAt: cashSummaries.createdAt }).from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1)
          ]);
          const lastOutAt = lastOutRows[0]?.createdAt;
          const dup = recentIns.find((r) => r.amountFils === amountDup && (!lastOutAt || r.createdAt.getTime() > lastOutAt.getTime()));
          if (dup) {
            return {
              id: dup.id,
              amountFils: dup.amountFils,
              reason: dup.reason,
              createdAt: dup.createdAt.toISOString(),
              denominations: parseDenominations(dup.denominations),
              shift: await loadShiftStatus(ctx, branch)
            };
          }
          if (replayStampPlausible(args.clientCreatedAt, args.clientRef)) {
            const openIn = recentIns.find((r) => !lastOutAt || r.createdAt.getTime() > lastOutAt.getTime());
            if (openIn) {
              await logOfflineEntryReview(ctx, branch, `Offline Cash In synced — Lofty ${branch.name} Branch`, `Device Cash In BD ${(amountDup / 1000).toFixed(3)} arrived after this shift was already open with Cash In BD ${(openIn.amountFils / 1000).toFixed(3)}. No second Cash In was saved; manager review.`);
              return {
                id: openIn.id,
                amountFils: openIn.amountFils,
                reason: openIn.reason,
                createdAt: openIn.createdAt.toISOString(),
                denominations: parseDenominations(openIn.denominations),
                shift: await loadShiftStatus(ctx, branch)
              };
            }
          }
        }
        throw new Error("Cash In is already done for this shift. Cash Out first — then Cash In opens again for the next shift.");
      }
      if (args.kind === "in" && !(replayStampPlausible(args.clientCreatedAt, args.clientRef) && args.pin) && !await checkShiftCodeAt(ctx, args.pin, clientDate(args.clientCreatedAt))) {
        throw new Error(`${BRANCH_CODE_LABELS[shiftCodeKindAt(clientDate(args.clientCreatedAt))]} is wrong. Cash In was not saved — enter the correct code.`);
      }
      const db = ctx.db();
      const counted = cleanDenominations(args.denominations);
      const amountFils = counted.length ? denominationsTotalFils(counted) : args.amountFils;
      if (amountFils <= 0) {
        throw new Error(args.kind === "in" ? "Count the cash first — enter how many of each note and coin." : "Enter an amount, e.g. 5.000");
      }
      let movementAt = clientDate(args.clientCreatedAt);
      let cashInClaimKey = "";
      if (args.kind === "in" && !args.clientCreatedAt) {
        const lastOutIdRows = await db.select({ id: cashSummaries.id }).from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1);
        cashInClaimKey = `shiftClaim:in:${branch.code}:${lastOutIdRows[0]?.id ?? 0}`;
        if (!await claimShiftOnce(ctx, cashInClaimKey)) {
          throw new Error("Cash In is already done for this shift. Cash Out first — then Cash In opens again for the next shift.");
        }
      }
      if (args.kind === "in") {
        const lastOutRows = await db.select({ createdAt: cashSummaries.createdAt }).from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(1);
        const lastOutAt = lastOutRows[0]?.createdAt;
        if (lastOutAt && movementAt.getTime() <= lastOutAt.getTime() && lastOutAt.getTime() - movementAt.getTime() <= 5 * 60 * 1000)
          movementAt = new Date(lastOutAt.getTime() + 1000);
      }
      let row;
      try {
        const insertedMovement = await db.insert(cashMovements).values({
          branchCode: branch.code,
          kind: args.kind,
          amountFils,
          reason: args.reason,
          denominations: counted.length ? JSON.stringify(counted) : "",
          clientRef: args.clientRef,
          createdAt: movementAt
        }).returning();
        row = insertedMovement[0];
      } catch (e) {
        if (cashInClaimKey)
          await releaseShiftClaim(ctx, cashInClaimKey);
        throw e;
      }
      if (!gateOpen)
        await logOfflineEntryReview(ctx, branch, `Offline cash entry synced — Lofty ${branch.name} Branch`, `Cash Out entry BD ${(amountFils / 1000).toFixed(3)} · ${args.reason} · Done on the device while internet was off; the shift was closed on the server when it synced, so it was saved for manager review instead of being lost.`);
      ctx.invalidateQueries();
      return {
        id: row?.id ?? 0,
        amountFils,
        reason: args.reason,
        createdAt: (row?.createdAt ?? new Date).toISOString(),
        denominations: counted,
        shift: await loadShiftStatus(ctx, branch)
      };
    }
  }),
  listCashMovements: defineAction({
    description: "Lists the logged-in branch's recent cash in/out drawer entries with today's in and out totals (Bahrain time).",
    request: object({ ...branchAuth }),
    response: object({
      movements: array(object({
        id: number2(),
        kind: _enum(["in", "out"]),
        amountFils: number2(),
        reason: string2(),
        createdAt: string2(),
        denominations: array(denominationSchema)
      })),
      todayInFils: number2(),
      todayOutFils: number2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const rows = await db.select().from(cashMovements).where(eq(cashMovements.branchCode, branch.code)).orderBy(desc(cashMovements.id)).limit(60);
      const todayKey = bahrainDayKey(new Date);
      const todayRows = await db.select().from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), sql`created_at >= ${bahrainDayStart(0).getTime()}`));
      const today = todayRows.filter((r) => bahrainDayKey(r.createdAt) === todayKey);
      return {
        movements: rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          amountFils: r.amountFils,
          reason: r.reason,
          createdAt: r.createdAt.toISOString(),
          denominations: parseDenominations(r.denominations)
        })),
        todayInFils: today.filter((r) => r.kind === "in").reduce((s, r) => s + r.amountFils, 0),
        todayOutFils: today.filter((r) => r.kind === "out").reduce((s, r) => s + r.amountFils, 0)
      };
    }
  }),
  getCashSummary: defineAction({
    description: "Cash Out picture for the logged-in branch's current shift — everything since the last Cash Out, across midnight, so a shift that was never cashed out keeps its full sale: sales split by Cash, Card, BenefitPay, Apple Pay, Talabat, Jahez and more, cash in, cash sales, cash out entries, expected drawer cash, void bills and cancelled orders, plus when the shift's Cash In was done, and each payment way's punched bills (bill number, time, amount) for its Details list. Preview only; nothing is saved.",
    request: object({ ...branchAuth }),
    response: object({ summary: cashSummarySchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { summary: await buildCashSummary(ctx, branch, [], "") };
    }
  }),
  saveCashOut: defineAction({
    description: "Cash Out: the worker counts the drawer note by note (BD 20 down to 25 fils); this saves the count against the expected cash and returns the one full cash summary bill with the sales split, difference, void bills and cancelled orders. If the counted cash is SHORT or OVER, the manager code is required first, the same as Void Bill: the branch sheet shows the amount big and clear with the required Reason / Incident Report box and ABC keyboard below, the worker writes the reason there and sends the request to the Owner/Manager section, then the Waiting for manager sheet shows with Back and Done on (only masked dots show while the manager types, and Logout is direct, no password), but while the approval is pending punching, Pickup, Cash In and every other work option stay dim and disabled — only Cash Out (reopens the waiting sheet) and Logout stay bright — until the manager enters the correct Cash Out code there (the Reason / Incident Report is written by the worker at the branch before sending and shown to the manager read-only), then the branch presses Finish Cash Out and it saves with that approved request (approvalId) tied to the exact counted / expected / difference figures and the summary bill comes up — Cash Out never saves by itself, only on a press, or the manager refuses and the count screen returns for a recount. Reload / re-login to the same branch while pending returns to the same locked state. Without approval and the written reason, a short/over Cash Out is not saved. The summary bill itself writes the SHORT by BD X.XXX / OVER by BD X.XXX line and, under it, the branch worker's Reason / Incident Report — on the branch receipt, its print and download, and the Manager Cash Out bill alike; an exact Cash Out bill carries neither line. The manager password can also be given directly (managerPassword) instead of an approval, with the branch worker's Reason / Incident Report in reason — both are required that way too. An exact Cash Out (difference 0) needs no manager code and no approval screen. Cash Out closes the shift — punching and all options lock again until the next Cash In. Top dashboard Total Sale: this Cash Out alone does not remove the top total — it stays until every active branch has cashed out (branch count from the live branch list); this branch stays done and any sale it punches after this Cash Out is next-day sale held out of the top until every branch has cashed out; when this is the last branch, the new day starts, the top resets and the held next-day sale shows (topSaleReset true), with old bills kept in history/reports.",
    request: object({
      ...branchAuth,
      workerName: string2().trim().max(60).default(""),
      denominations: array(denominationSchema).max(20),
      managerPassword: string2().max(60).default(""),
      approvalId: number2().int().min(0).default(0),
      reason: string2().trim().max(1000).default(""),
      reasonOption: reasonOptionField,
      clientRef: string2().trim().max(80).default(""),
      offlineQueued: boolean2().default(false),
      clientCreatedAt: clientCreatedAtField
    }),
    response: object({
      summary: cashSummarySchema,
      shift: shiftStatusSchema,
      topCycle: topSaleCycleSchema,
      topSaleReset: boolean2()
    }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(ctx, args.branchCode, args.token, args.clientCreatedAt, args.clientRef);
      const db = ctx.db();
      if (args.clientRef) {
        const existing = await db.select().from(cashSummaries).where(and(eq(cashSummaries.branchCode, branch.code), eq(cashSummaries.clientRef, args.clientRef))).limit(1);
        if (existing[0]) {
          const parsed = cashSummarySchema.safeParse(JSON.parse(existing[0].snapshot || "{}"));
          if (parsed.success) {
            const allBillRows = await db.select().from(bills);
            const top = await loadTopSaleCycle(ctx, await loadBranches(ctx), allBillRows);
            return {
              summary: withDemoSummaryPhone(parsed.data),
              shift: await loadShiftStatus(ctx, branch),
              topCycle: top.cycle,
              topSaleReset: false
            };
          }
        }
      }
      const counted = cleanDenominations(args.denominations);
      let replayClosedShift = false;
      if (!await shiftIsOpen(ctx, branch)) {
        if (args.clientCreatedAt) {
          const at = clientDate(args.clientCreatedAt);
          const countedFils = denominationsTotalFils(counted);
          const recent = await db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(5);
          const dup = recent.find((r) => r.countedFils === countedFils && r.createdAt.getTime() >= at.getTime() - 5 * 60 * 1000);
          if (dup) {
            const parsed = cashSummarySchema.safeParse(JSON.parse(dup.snapshot || "{}"));
            if (parsed.success) {
              const allBillRows = await db.select().from(bills);
              const top = await loadTopSaleCycle(ctx, await loadBranches(ctx), allBillRows);
              return {
                summary: withDemoSummaryPhone(parsed.data),
                shift: await loadShiftStatus(ctx, branch),
                topCycle: top.cycle,
                topSaleReset: false
              };
            }
          }
          if (await shiftWasOpenAt(ctx, branch, at)) {
            throw new Error("Cash Out is already saved for this shift. This pending Cash Out count is different, so it was not saved again — manager can check it in Offline & Backup.");
          }
        }
        if (args.offlineQueued && replayStampPlausible(args.clientCreatedAt, args.clientRef)) {
          replayClosedShift = true;
        } else {
          throw new Error("Cash In first.");
        }
      }
      const summary = await buildCashSummary(ctx, branch, counted, args.workerName, replayStampPlausible(args.clientCreatedAt, args.clientRef) ? clientDate(args.clientCreatedAt).getTime() : 0);
      let reason = "";
      let reasonOption = "";
      let offlineReview = false;
      if (summary.differenceFils !== 0) {
        const shortOver = summary.differenceFils < 0 ? `SHORT by BD ${(-summary.differenceFils / 1000).toFixed(3)}` : `OVER by BD ${(summary.differenceFils / 1000).toFixed(3)}`;
        const offlineStampOk = args.offlineQueued && args.clientRef ? await plausibleOfflineCashOutStamp(ctx, branch, args.clientCreatedAt) : false;
        if (replayClosedShift) {
          offlineReview = true;
          reasonOption = isApprovalReasonOption(args.reasonOption) ? args.reasonOption : "";
          reason = args.reason || "Offline Cash Out — pressed on the device while internet was off; the shift was closed on the server when it synced. Manager review.";
        } else if (args.approvalId > 0) {
          const approval = await loadVoidApproval(ctx, args.approvalId);
          if (!approval || approval.status !== "approved" || approval.branchCode !== branch.code || approval.kind !== "cashout" || approval.countedFils !== summary.countedFils || approval.expectedFils !== summary.expectedCashFils || approval.differenceFils !== summary.differenceFils) {
            throw new Error(`Cash is ${shortOver}. Manager approval is not ready for this count — Cash Out was not saved. The worker must write the Reason / Incident Report at the branch and the manager must enter the correct code in the Manager section first.`);
          }
          reason = approval.managerReason.trim() || args.reason;
          reasonOption = approval.reasonOption;
          if (!isApprovalReasonOption(reasonOption)) {
            throw new Error(`Cash is ${shortOver}. Select the reason first — Guest Care, Guest Request, Manager Decision or IR — at the branch Cash Out screen. Cash Out was not saved.`);
          }
          if (!reason) {
            throw new Error(`Cash is ${shortOver}. Manager approval is not ready for this count — Cash Out was not saved. The worker must write the Reason / Incident Report at the branch and the manager must enter the correct code in the Manager section first.`);
          }
        } else if (offlineStampOk && args.clientCreatedAt && args.reason && isApprovalReasonOption(args.reasonOption)) {
          reasonOption = args.reasonOption;
          offlineReview = true;
          reason = args.reason;
        } else if (offlineStampOk) {
          offlineReview = true;
          reasonOption = isApprovalReasonOption(args.reasonOption) ? args.reasonOption : "";
          reason = args.reason || "Offline Cash Out — count was exact on the device; difference found on sync. Manager review.";
        } else if (!await checkApprovalCodeLimited(ctx, "cashout", branch, args.managerPassword, "Cash Out was not saved.")) {
          throw new Error(`Cash is ${shortOver}. Manager code is required — Cash Out was not saved. Write the Reason / Incident Report at the branch, send the request and the manager will enter the code in the Manager section.`);
        } else if (!args.reason) {
          throw new Error(`Cash is ${shortOver}. Manager code is required — Cash Out was not saved. The Reason / Incident Report must also be written at the branch before approving.`);
        } else if (!isApprovalReasonOption(args.reasonOption)) {
          throw new Error(`Cash is ${shortOver}. Select the reason first — Guest Care, Guest Request, Manager Decision or IR. Cash Out was not saved.`);
        } else {
          reason = args.reason;
          reasonOption = args.reasonOption;
        }
      }
      let summaryAt = clientDate(args.clientCreatedAt);
      const lastInRows = await db.select({
        id: cashMovements.id,
        createdAt: cashMovements.createdAt
      }).from(cashMovements).where(and(eq(cashMovements.branchCode, branch.code), eq(cashMovements.kind, "in"))).orderBy(desc(cashMovements.id)).limit(1);
      const lastInAt = lastInRows[0]?.createdAt;
      if (lastInAt && summaryAt.getTime() <= lastInAt.getTime() && lastInAt.getTime() - summaryAt.getTime() <= 5 * 60 * 1000)
        summaryAt = new Date(lastInAt.getTime() + 1000);
      let cashOutClaimKey = "";
      if (!args.clientCreatedAt && !args.offlineQueued) {
        cashOutClaimKey = `shiftClaim:out:${branch.code}:${lastInRows[0]?.id ?? 0}`;
        if (!await claimShiftOnce(ctx, cashOutClaimKey)) {
          throw new Error("Cash Out is already saved for this shift. Refresh — the saved Cash Out bill is in Cash Out Bills.");
        }
      }
      let row;
      try {
        const insertedSummary = await db.insert(cashSummaries).values({
          branchCode: branch.code,
          workerName: args.workerName,
          countedFils: summary.countedFils,
          expectedFils: summary.expectedCashFils,
          differenceFils: summary.differenceFils,
          denominations: JSON.stringify(counted),
          snapshot: "",
          managerReason: reason,
          reasonOption,
          clientRef: args.clientRef,
          createdAt: summaryAt
        }).returning();
        row = insertedSummary[0];
      } catch (e) {
        if (cashOutClaimKey)
          await releaseShiftClaim(ctx, cashOutClaimKey);
        throw e;
      }
      if (!row) {
        if (cashOutClaimKey)
          await releaseShiftClaim(ctx, cashOutClaimKey);
        throw new Error("Cash Out could not be saved. Try again.");
      }
      const saved = {
        ...summary,
        managerReason: reason,
        reasonOption,
        id: row.id,
        generatedAt: row.createdAt.toISOString()
      };
      await db.update(cashSummaries).set({ snapshot: JSON.stringify(saved) }).where(eq(cashSummaries.id, row.id));
      if (offlineReview) {
        await db.insert(voidApprovals).values({
          branchCode: branch.code,
          billId: 0,
          kind: "cashout",
          differenceFils: summary.differenceFils,
          countedFils: summary.countedFils,
          expectedFils: summary.expectedCashFils,
          managerReason: `OFFLINE CASH OUT — MANAGER REVIEW: ${reason}`,
          reasonOption,
          status: "pending"
        });
      }
      if (args.approvalId > 0 && summary.differenceFils !== 0) {
        await db.update(voidApprovals).set({ status: "done", dotCount: 0, updatedAt: new Date }).where(eq(voidApprovals.id, args.approvalId));
      }
      if (replayClosedShift && summary.differenceFils === 0) {
        await logSecurityEvent(ctx, {
          kind: "cashout_offline_review",
          role: "branch",
          branchCode: branch.code,
          title: `Offline Cash Out synced — Lofty ${branch.name} Branch`,
          detail: `Counted BD ${(summary.countedFils / 1000).toFixed(3)} · Expected BD ${(summary.expectedCashFils / 1000).toFixed(3)} · Pressed on the device while internet was off; the shift was closed on the server when it synced, so the Cash Out summary was saved for manager review instead of disappearing.`
        });
      }
      if (summary.differenceFils !== 0) {
        await logSecurityEvent(ctx, {
          kind: offlineReview ? "cashout_offline_review" : "cashout_short_over",
          role: "branch",
          branchCode: branch.code,
          title: `Cash Out ${summary.differenceFils < 0 ? "SHORT" : "OVER"} — Lofty ${branch.name} Branch`,
          detail: `${summary.differenceFils < 0 ? "SHORT" : "OVER"} by BD ${(Math.abs(summary.differenceFils) / 1000).toFixed(3)} · Counted BD ${(summary.countedFils / 1000).toFixed(3)} · Expected BD ${(summary.expectedCashFils / 1000).toFixed(3)}${reasonOption ? ` · Reason: ${reasonOption}` : ""}${offlineReview ? " · Saved offline, manager review waiting" : " · Manager approved"}`
        });
      }
      const allBillRows = await db.select().from(bills);
      const top = await loadTopSaleCycle(ctx, await loadBranches(ctx), allBillRows);
      ctx.invalidateQueries();
      return {
        summary: saved,
        shift: await loadShiftStatus(ctx, branch),
        topCycle: top.cycle,
        topSaleReset: top.reset
      };
    }
  }),
  listCashSummaries: defineAction({
    description: "Lists the logged-in branch's saved Cash Out summary bills, newest first, each exactly as it came out so it can be shown, printed or downloaded again. A short/over bill carries its SHORT/OVER by BD X.XXX line and the branch worker's written Reason / Incident Report on the bill itself; an exact Cash Out bill carries neither.",
    request: object({ ...branchAuth }),
    response: object({ summaries: array(cashSummarySchema) }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db();
      const rows = await db.select().from(cashSummaries).where(eq(cashSummaries.branchCode, branch.code)).orderBy(desc(cashSummaries.id)).limit(30);
      const summaries = [];
      for (const row of rows) {
        try {
          const parsed = cashSummarySchema.safeParse(JSON.parse(row.snapshot));
          if (parsed.success)
            summaries.push({
              ...withDemoSummaryPhone(parsed.data),
              managerReason: row.managerReason || parsed.data.managerReason,
              reasonOption: row.reasonOption || parsed.data.reasonOption
            });
        } catch {}
      }
      return { summaries };
    }
  }),
  getManagerPaymentMethods: defineAction({
    description: "Owner/Manager Payment Methods option: the punching payment methods list with each method ON or OFF. ON methods show on the punching payment screen in every branch; OFF methods stay hidden there. On Account and Other are deleted and do not show. Manager only — branch and Accounts logins cannot read or change this list here (branches receive the ON list with the punching screen data).",
    request: object({ token: string2().max(200) }),
    response: object({ methods: array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return { methods: await loadPaymentMethods(ctx) };
    }
  }),
  getManagerNotificationSettings: defineAction({
    description: "Owner/Manager Notification Settings screen: the saved Push / Email on-off choices for Void Bill approval, Cash short or over alert, Branch offline alert, Low stock alert and Daily sales report. Manager only — branch, Accounts and Store Keeper logins cannot read or change these settings.",
    request: object({ token: string2().max(200) }),
    response: object({ settings: notificationSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return { settings: await loadNotificationSettings(ctx) };
    }
  }),
  saveManagerNotificationSettings: defineAction({
    description: "Owner/Manager Notification Settings screen, Save Changes button: saves the whole Push / Email on-off set for Void Bill approval, Cash short or over alert, Branch offline alert, Low stock alert and Daily sales report on the server, so the choices stay saved after logout, reload and restart. Manager only.",
    request: object({
      token: string2().max(200),
      settings: notificationSettingsSchema
    }),
    response: object({
      settings: notificationSettingsSchema,
      saved: literal(true)
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      await saveSetting(ctx, "notificationSettingsJson", JSON.stringify(args.settings));
      ctx.invalidateQueries();
      return { settings: args.settings, saved: true };
    }
  }),
  getThemeSettings: defineAction({
    description: "Loads the saved colour themes: the Main Page Theme for the first screen before login, the Owner Theme for Owner / Manager, Accounts and Store Keeper screens and the separate Branch Theme for every branch screen. Read-only here — themes are changed only in Owner / Manager > My Profile > Themes, and a tapped colour applies only after the Save button below is pressed.",
    request: object({}),
    response: object({ settings: themeSettingsSchema }),
    async handler(ctx) {
      return { settings: await loadThemeSettings(ctx) };
    }
  }),
  saveManagerThemeSettings: defineAction({
    description: "Owner/Manager My Profile > Themes screen, Save button: saves the Main Page Theme (first screen before login), the Owner Theme (Owner / Manager, Accounts and Store Keeper screens), the separate Branch Theme (every branch screen) and the Theme Lock on the server — a tapped colour applies only when Save is pressed, and while the Theme Lock is on the colours cannot change at all until it is unlocked and saved — so the chosen colours stay saved after logout, reload and restart and show on every phone and computer. Manager only — branch, Accounts and Store Keeper logins cannot change themes and never see the lock.",
    request: object({
      ...managerAuth,
      settings: themeSettingsSchema
    }),
    response: object({
      settings: themeSettingsSchema,
      saved: literal(true)
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const current = await loadThemeSettings(ctx);
      if (current.locked && (args.settings.mainTheme !== current.mainTheme || args.settings.ownerTheme !== current.ownerTheme || args.settings.branchTheme !== current.branchTheme)) {
        throw new Error("Themes are locked. Unlock the Theme Lock and press Save first, then change the colours.");
      }
      await saveSetting(ctx, "themeSettingsJson", JSON.stringify(args.settings));
      ctx.invalidateQueries();
      return { settings: args.settings, saved: true };
    }
  }),
  saveSettingsAlertEmailAddress: defineAction({
    description: "Owner/Manager My Account, Settings Alert Email Address option, Save button: saves the email address for notification email alerts on the server so it stays saved after reload and login and can be changed any time; saving an empty address clears it. A wrong email address is refused with a clear error and nothing saves. Manager only — branch, Accounts and Store Keeper cannot read or change it. This saves the address only; it does not claim any email was sent.",
    request: object({
      token: string2().trim().min(1).max(200),
      email: string2().trim().max(254, "Email address is too long.")
    }),
    response: object({
      settingsAlertEmailAddress: string2(),
      saved: literal(true)
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const email = args.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        throw new Error("Enter a correct email address, like name@example.com. Nothing was saved.");
      }
      await saveSetting(ctx, "settingsAlertEmailAddress", email);
      ctx.invalidateQueries();
      return { settingsAlertEmailAddress: email, saved: true };
    }
  }),
  addManagerPaymentMethod: defineAction({
    description: "Owner/Manager Payment Methods option: adds a new payment method for punching (e.g. STC Pay). The new method is ON at once and shows on the punching payment screen in every branch, including in a split payment. A name already on the list is refused. Manager only.",
    request: object({
      token: string2().max(200),
      name: string2().trim().min(1, "Write the payment method name first.").max(30, "Payment method name is too long — keep it short."),
      clientRef: clientRefField
    }),
    response: object({ methods: array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult(ctx, "addManagerPaymentMethod", args.clientRef);
      if (doneV283)
        return doneV283;
      const name = args.name.replace(/\s+/g, " ");
      if (name.includes("+")) {
        throw new Error("Payment method name cannot have a + sign. Write the name without it.");
      }
      if (name.toLowerCase() === "unpaid" || name.toLowerCase() === "on account" || name.toLowerCase() === "other") {
        throw new Error("That name cannot be a payment method. Write another name.");
      }
      const methods = await loadPaymentMethods(ctx);
      if (methods.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`“${name}” payment method is already on the list.`);
      }
      if (methods.length >= 30) {
        throw new Error("Payment methods list is full. Delete an old method first, then add the new one.");
      }
      methods.push({ name, active: true });
      const resultV283 = { methods: await savePaymentMethods(ctx, methods) };
      await saveClientRefResult(ctx, "addManagerPaymentMethod", args.clientRef, resultV283);
      return resultV283;
    }
  }),
  setManagerPaymentMethodActive: defineAction({
    description: "Owner/Manager Payment Methods option: turns one punching payment method ON or OFF. OFF hides it from the punching payment screen in every branch (old bills keep their payment name); ON shows it again. Cash cannot be turned OFF — the Cash In / Cash Out drawer needs it. Manager only.",
    request: object({
      clientRef: clientRefField,
      token: string2().max(200),
      name: string2().trim().min(1).max(30),
      active: boolean2()
    }),
    response: object({ methods: array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "setManagerPaymentMethodActive", args.clientRef);
      if (doneV285)
        return doneV285;
      if (args.name.toLowerCase() === "cash" && !args.active) {
        throw new Error("Cash cannot be turned OFF — the Cash In / Cash Out drawer needs Cash.");
      }
      const methods = await loadPaymentMethods(ctx);
      const method = methods.find((m) => m.name.toLowerCase() === args.name.toLowerCase());
      if (!method) {
        throw new Error(`“${args.name}” payment method is not on the list. Refresh and try again.`);
      }
      method.active = args.active;
      const resultV285 = { methods: await savePaymentMethods(ctx, methods) };
      await saveClientRefResult(ctx, "setManagerPaymentMethodActive", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  deleteManagerPaymentMethod: defineAction({
    description: "Owner/Manager Payment Methods option: deletes one punching payment method from the list, so it leaves the punching payment screen in every branch. Old bills, Cash Out breakdowns and the Payments report keep the payment name they were punched with. Cash cannot be deleted — the Cash In / Cash Out drawer needs it. Manager only.",
    request: object({
      clientRef: clientRefField,
      token: string2().max(200),
      name: string2().trim().min(1).max(30)
    }),
    response: object({ methods: array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV285 = await storedClientRefResult(ctx, "deleteManagerPaymentMethod", args.clientRef);
      if (doneV285)
        return doneV285;
      if (args.name.toLowerCase() === "cash") {
        throw new Error("Cash cannot be deleted — the Cash In / Cash Out drawer needs Cash.");
      }
      const methods = await loadPaymentMethods(ctx);
      const next = methods.filter((m) => m.name.toLowerCase() !== args.name.toLowerCase());
      if (next.length === methods.length) {
        throw new Error(`“${args.name}” payment method is not on the list. Refresh and try again.`);
      }
      const resultV285 = { methods: await savePaymentMethods(ctx, next) };
      await saveClientRefResult(ctx, "deleteManagerPaymentMethod", args.clientRef, resultV285);
      return resultV285;
    }
  }),
  getOfflineBackup: defineAction({
    description: "Owner/Manager only: the Offline Mode ON/OFF state (Manager control — nothing about it shows in a branch), whole-system record counts, when the last Backup file was made, and the automatic online backups list with date — Daily and Weekly, each made by the system itself (opening this option only shows the list, it makes no backup — owner order 2026-12-19 after clearing all demo testing backups, so the list stays empty until Backup Now or the nightly automatic backup makes a new one; old backups stay safe and are never deleted by opening).",
    request: object({ token: string2().max(200) }),
    response: object({
      offlineMode: boolean2(),
      lastBackupAt: string2(),
      counts: record(string2(), number2()),
      totalRecords: number2(),
      dailyBackups: array(object({
        id: number2(),
        backupDate: string2(),
        kind: string2(),
        totalRecords: number2(),
        sizeBytes: number2(),
        createdAt: string2(),
        updatedAt: string2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const counts = {};
      let totalRecords = 0;
      for (const { name, table } of BACKUP_TABLES) {
        const rows = await db.select().from(table);
        counts[name] = rows.length;
        totalRecords += rows.length;
      }
      return {
        offlineMode: await offlineModeEnabled(ctx),
        lastBackupAt: await (async () => {
          const stored = await storedSetting(ctx, "lastBackupAt");
          const backups = await listDailyBackups(ctx);
          const newest = backups.reduce((max, b) => b.updatedAt > max ? b.updatedAt : max, stored);
          return newest;
        })(),
        counts,
        totalRecords,
        dailyBackups: await listDailyBackups(ctx)
      };
    }
  }),
  setOfflineMode: defineAction({
    description: "Owner/Manager only: Offline Mode is locked ON (owner order 2026-12-20) — this never turns it OFF. With no internet, punching, bills and Cash In-Out save on the device and sync to the server / Manager when internet returns. It shows only in Owner/Manager, never in a branch.",
    request: object({
      token: string2().max(200),
      enabled: boolean2()
    }),
    response: object({ offlineMode: boolean2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      args.enabled;
      await saveSetting(ctx, "offlineMode", "1");
      ctx.invalidateQueries();
      return { offlineMode: true };
    }
  }),
  exportBackup: defineAction({
    description: "Owner/Manager only: makes one Backup file with the whole system data — every branch bill, cash, menu, stock, inventory, staff and settings — to download and keep safe. Restore brings this same file back.",
    request: object({ token: string2().max(200) }),
    response: object({
      fileName: string2(),
      content: string2(),
      totalRecords: number2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const backup = await buildFullBackup(ctx);
      await saveSetting(ctx, "lastBackupAt", backup.createdAt.toISOString());
      const stamp = backup.createdAt.toISOString().slice(0, 16).replace(/[:T]/g, "-");
      return {
        fileName: `lofty-pos-backup-${stamp}.json`,
        content: backup.content,
        totalRecords: backup.totalRecords
      };
    }
  }),
  runDailyBackup: defineAction({
    description: "Automatic online backups (owner rule 2026-12-17): the system itself runs this every night so the Daily and Weekly full backups are made and kept safe on the server — Daily every day, Weekly every week, old backups never deleted. It only saves the current period backups server-side and returns their dates and record count; listing, downloading and restoring backups stays Owner/Manager only in Offline & Backup.",
    request: object({}),
    response: object({
      backupDate: string2(),
      weeklyDate: string2(),
      totalRecords: number2(),
      made: boolean2()
    }),
    async handler(ctx) {
      const { daily, periods, made } = await ensurePeriodBackups(ctx, false);
      return {
        backupDate: daily.backupDate,
        weeklyDate: periods.weekly,
        totalRecords: daily.totalRecords,
        made
      };
    }
  }),
  makeDailyBackupNow: defineAction({
    description: "Owner/Manager only: makes/refreshes the current Daily and Weekly automatic backups right now from Offline & Backup, so the saved backups carry the latest data. Old backups stay safe.",
    request: object({ token: string2().max(200) }),
    response: object({
      backupDate: string2(),
      weeklyDate: string2(),
      totalRecords: number2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const { daily, periods } = await ensurePeriodBackups(ctx, true);
      ctx.invalidateQueries();
      return {
        backupDate: daily.backupDate,
        weeklyDate: periods.weekly,
        totalRecords: daily.totalRecords
      };
    }
  }),
  downloadDailyBackup: defineAction({
    description: "Owner/Manager only: downloads one saved automatic backup (Daily, Weekly, or a before-restore backup) from Offline & Backup as the backup file, so it can be kept safe or restored from file later. The same content also makes that backup's Full Data PDF in the app.",
    request: object({
      token: string2().max(200),
      id: number2().int().positive()
    }),
    response: object({
      fileName: string2(),
      content: string2(),
      totalRecords: number2(),
      backupDate: string2(),
      kind: string2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const row = (await db.select().from(dailyBackups).where(eq(dailyBackups.id, args.id)))[0];
      if (!row || row.kind !== "daily" && row.kind !== "weekly" && row.kind !== "before-restore")
        throw new Error("This backup is not on the list. Refresh and try again.");
      return {
        fileName: `lofty-pos-backup-${row.kind}-${row.backupDate}.json`,
        content: scrubBackupContent(row.content),
        totalRecords: row.totalRecords,
        backupDate: row.backupDate,
        kind: row.kind
      };
    }
  }),
  restoreDailyBackup: defineAction({
    description: "Owner/Manager only: restores one saved automatic backup (Daily, Weekly, or before-restore) from Offline & Backup — the whole system data goes back to that backup. Before restoring, the current data is saved by itself as a before-restore backup in the same list, so the restore can always be undone. Old backups are never deleted by a restore.",
    request: object({
      token: string2().max(200),
      id: number2().int().positive()
    }),
    response: object({
      totalRecords: number2(),
      backupDate: string2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const row = (await db.select().from(dailyBackups).where(eq(dailyBackups.id, args.id)))[0];
      if (!row || row.kind !== "daily" && row.kind !== "weekly" && row.kind !== "before-restore")
        throw new Error("This backup is not on the list. Refresh and try again.");
      const { tables } = parseBackupContent(row.content);
      await saveBeforeRestoreBackup(ctx);
      const totalRecords = await restoreBackupTables(ctx, tables, args.token);
      return { totalRecords, backupDate: row.backupDate };
    }
  }),
  restoreBackup: defineAction({
    description: "Owner/Manager only: restores a Lofty POS Backup file made by Backup download — the whole system data in the file replaces the current data. Only a real Lofty POS backup file is accepted. Before restoring, the current data is saved by itself as a before-restore backup in Offline & Backup, so the restore can always be undone.",
    request: object({
      token: string2().max(200),
      content: string2().min(2).max(60000000)
    }),
    response: object({ totalRecords: number2() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const { tables } = parseBackupContent(args.content);
      await saveBeforeRestoreBackup(ctx);
      const totalRecords = await restoreBackupTables(ctx, tables, args.token);
      return { totalRecords };
    }
  }),
  getLoadTestStatus: defineAction({
    description: "Owner/Manager Load Test option: how many test bills are in the system right now, per branch and in total, with each branch's test sales. Manager only.",
    request: object({ ...managerAuth }),
    response: object({
      totalBills: number2(),
      totalFils: number2(),
      perPayment: array(object({
        payment: string2(),
        bills: number2(),
        totalFils: number2()
      })),
      perBranch: array(object({
        code: string2(),
        name: string2(),
        bills: number2(),
        totalFils: number2(),
        firstBillNo: number2(),
        lastBillNo: number2(),
        duplicateBillNos: number2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return loadTestStatus(ctx);
    }
  }),
  runLoadTest: defineAction({
    description: "Owner/Manager Load Test option: the owner writes how many bills per branch and the bill amount (default 100 bills of BD 10.000), and it punches that many paid bills in every active branch at the same time through the real punching path, shared across Cash, Card, Jahez, Talabat, Keeta, Apple Pay and BenefitPay, so the sales show live on the dashboard. Reports saved bills, errors, duplicate bill numbers and time taken. Running again punches more test bills; Delete Test Bills removes them all. Manager only.",
    request: object({
      ...managerAuth,
      billsPerBranch: number2().int("Write bills per branch as a whole number.").min(1, "Write at least 1 bill per branch.").max(500, "Maximum 500 bills per branch in one test.").default(100),
      amountFils: number2().int("Write the bill amount in BD, e.g. 10 or 2.500.").min(100, "Bill amount must be at least BD 0.100.").max(1e6, "Bill amount can be at most BD 1,000.000.").default(1e4)
    }),
    response: object({
      alreadyDone: boolean2(),
      attempted: number2(),
      saved: number2(),
      errors: array(string2()),
      totalMs: number2(),
      totalBills: number2(),
      totalFils: number2(),
      perPayment: array(object({
        payment: string2(),
        bills: number2(),
        totalFils: number2()
      })),
      perBranch: array(object({
        code: string2(),
        name: string2(),
        bills: number2(),
        totalFils: number2(),
        firstBillNo: number2(),
        lastBillNo: number2(),
        duplicateBillNos: number2()
      }))
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const before = await loadTestStatus(ctx);
      const runRef = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const branches = (await loadBranches(ctx)).filter((b) => b.active);
      for (const branch of branches) {
        if (!await shiftIsOpen(ctx, branch)) {
          await db.insert(cashMovements).values({
            branchCode: branch.code,
            kind: "in",
            amountFils: 1e4,
            reason: LOAD_TEST_TAG,
            denominations: "",
            clientRef: `${LOAD_TEST_TAG}-cashin-${branch.code}`
          });
        }
      }
      const jobs = [];
      const t0 = Date.now();
      for (const branch of branches) {
        for (let i = 0;i < args.billsPerBranch; i++) {
          jobs.push(punchBill(ctx, branch, {
            orderType: "Take Away",
            payment: LOAD_TEST_PAYMENTS[i % LOAD_TEST_PAYMENTS.length] ?? "Cash",
            splits: [],
            discountPct: 0,
            paidFils: args.amountFils,
            note: LOAD_TEST_TAG,
            clientRef: `${LOAD_TEST_TAG}-${runRef}-${branch.code}-${i}`,
            clientCreatedAt: "",
            lines: [
              { itemId: 0, name: "Load Test Item", priceFils: args.amountFils, qty: 1 }
            ]
          }).then(() => "", (e) => `${branch.code}#${i}: ${e instanceof Error ? e.message : String(e)}`));
        }
      }
      const results = await Promise.all(jobs);
      const totalMs = Date.now() - t0;
      const after = await loadTestStatus(ctx);
      ctx.invalidateQueries();
      return {
        alreadyDone: false,
        attempted: jobs.length,
        saved: after.totalBills - before.totalBills,
        errors: results.filter(Boolean).slice(0, 20),
        totalMs,
        totalBills: after.totalBills,
        totalFils: after.totalFils,
        perPayment: after.perPayment,
        perBranch: after.perBranch
      };
    }
  }),
  cleanupLoadTest: defineAction({
    description: "Owner/Manager Load Test option: deletes every test bill, its lines and any test Cash In, leaving all real bills and sales untouched, and reports how many were deleted. Manager only.",
    request: object({ ...managerAuth }),
    response: object({
      deletedBills: number2(),
      deletedLines: number2(),
      deletedCashIns: number2(),
      remainingTestBills: number2()
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db();
      const rows = await db.select().from(bills).where(eq(bills.note, LOAD_TEST_TAG));
      const ids = rows.map((r) => r.id);
      let deletedLines = 0;
      if (ids.length) {
        const lines = await db.select().from(billLines).where(inArray(billLines.billId, ids));
        deletedLines = lines.length;
        await db.delete(billIngredientUsage).where(inArray(billIngredientUsage.billId, ids));
        await db.delete(billLines).where(inArray(billLines.billId, ids));
        await db.delete(bills).where(eq(bills.note, LOAD_TEST_TAG));
      }
      const cashIns = await db.select().from(cashMovements).where(eq(cashMovements.reason, LOAD_TEST_TAG));
      await db.delete(cashMovements).where(eq(cashMovements.reason, LOAD_TEST_TAG));
      const remaining = await db.select().from(bills).where(eq(bills.note, LOAD_TEST_TAG));
      ctx.invalidateQueries();
      return {
        deletedBills: rows.length,
        deletedLines,
        deletedCashIns: cashIns.length,
        remainingTestBills: remaining.length
      };
    }
  })
};

// server/main.ts
var root = fileURLToPath(new URL("..", import.meta.url));
var publicDir = join(root, "public");
var port = Number(process.env.PORT || 3000);
var dbPath = process.env.DB_PATH || join(root, "lofty-donut-pos.db");
var sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
var db = drizzle(sqlite, { schema: exports_schema });
db.batch = async (queries) => {
  const runAll = sqlite.transaction((qs) => qs.map((q) => {
    const sqlText = String(q.toSQL?.().sql ?? "").trim().toLowerCase();
    const returnsRows = sqlText.startsWith("select") || sqlText.includes(" returning");
    return returnsRows ? q.all() : q.run();
  }));
  return runAll(queries);
};
async function migrate() {
  sqlite.exec("CREATE TABLE IF NOT EXISTS _applied_migrations (name TEXT PRIMARY KEY)");
  const done = new Set(sqlite.prepare("SELECT name FROM _applied_migrations").all().map((r) => r.name));
  const files = (await readdir(join(root, "drizzle"))).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (done.has(file))
      continue;
    const sqlText = await readFile(join(root, "drizzle", file), "utf8");
    const statements = sqlText.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    const runAll = sqlite.transaction(() => {
      for (const stmt of statements)
        sqlite.exec(stmt);
      sqlite.prepare("INSERT INTO _applied_migrations (name) VALUES (?)").run(file);
    });
    runAll();
    console.log(`migration applied: ${file}`);
  }
}
var ctx = {
  db: () => db,
  invalidateQueries: () => {}
};
var MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".cjs": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ico": "image/x-icon"
};
function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(text);
}
async function handleAction(req, res) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8000000) {
      sendJson(res, 413, { error: "Request too large." });
      return;
    }
  }
  let body;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    sendJson(res, 400, { error: "Bad request." });
    return;
  }
  const name = String(body.action || "");
  const action = Actions[name];
  if (!action) {
    sendJson(res, 404, { error: "Unknown action." });
    return;
  }
  try {
    await (LOGIN_FIRST_ACTIONS.has(name) ? migrated : ready);
    const args = action.request.parse(body.args ?? {});
    const data = await action.handler(ctx, args);
    const checked = action.response.parse(data);
    sendJson(res, 200, { data: checked });
  } catch (err) {
    if (err && Array.isArray(err.issues)) {
      sendJson(res, 422, {
        error: `invalid args: ${JSON.stringify(err.issues)}`,
        issues: err.issues
      });
      return;
    }
    const message = err instanceof Error && err.message ? err.message.split(`
`)[0].slice(0, 480) : "Something went wrong. Please try again.";
    console.error(`action ${name} failed:`, err);
    sendJson(res, 400, { error: message });
  }
}
var gzipCache = new Map;
var GZIP_EXTS = new Set([".html", ".js", ".cjs", ".css", ".json", ".webmanifest", ".svg"]);
async function serveStatic(urlPath, req, res) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(publicDir, clean === "/" ? "index.html" : clean);
  if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
    if (extname(clean)) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not found");
      return;
    }
    filePath = join(publicDir, "index.html");
  }
  try {
    const data = await readFile(filePath);
    const type = MIME[extname(filePath)] || "application/octet-stream";
    const isHtml = filePath.endsWith("index.html");
    const isPwaShell = filePath.endsWith("sw.js") || filePath.endsWith("sw.cjs") || filePath.endsWith("manifest.webmanifest");
    const headers = {
      "content-type": type,
      "cache-control": isHtml || isPwaShell ? "no-store" : "public, max-age=31536000, immutable",
      ...isPwaShell ? { "service-worker-allowed": "/" } : {}
    };
    if (GZIP_EXTS.has(extname(filePath)) && String(req.headers["accept-encoding"] || "").includes("gzip")) {
      let gz = gzipCache.get(filePath);
      if (!gz) {
        gz = gzipSync(data, { level: 6 });
        gzipCache.set(filePath, gz);
      }
      headers["content-encoding"] = "gzip";
      headers["vary"] = "accept-encoding";
      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? undefined : gz);
      return;
    }
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
}
var LOGIN_FIRST_ACTIONS = new Set([
  "branchLogin",
  "managerLogin",
  "accountsLogin",
  "storeLogin",
  "branchSession",
  "managerSession",
  "accountsSession",
  "storeSession",
  "branchLoginStatus",
  "managerSetupStatus",
  "accountsSetupStatus",
  "storeSetupStatus"
]);
var bootStartedAt = Date.now();
var migrated = (async () => {
  await migrate();
  console.log(`Lofty POS tables ready in ${Date.now() - bootStartedAt}ms`);
})();
var ready = (async () => {
  await migrated;
  try {
    await Actions.seedStarter.handler(ctx, {});
  } catch (err) {
    console.error("seedStarter on boot failed:", err);
  }
  console.log(`Lofty POS data ready in ${Date.now() - bootStartedAt}ms`);
})();
createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/healthz") {
    sendJson(res, 200, { ok: true, service: "lofty-donut-pos" });
    return;
  }
  if (url.pathname === "/actions" && req.method === "POST") {
    handleAction(req, res);
    return;
  }
  if (req.method === "GET" || req.method === "HEAD") {
    serveStatic(url.pathname, req, res);
    return;
  }
  res.writeHead(405, { "content-type": "text/plain" });
  res.end("Method not allowed");
}).listen(port, () => {
  console.log(`Lofty POS demo listening on port ${port}`);
});

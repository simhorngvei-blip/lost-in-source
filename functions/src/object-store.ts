// Only the object operations used by media processing and cleanup. GCS and
// Supabase implementations must preserve conditional-create semantics.
export interface ObjectMetadata {
 size?:number|string;contentType?:string;generation?:number|string;
 metadata?:Record<string,unknown>;
}
export interface ObjectSaveOptions {
 resumable?:boolean;preconditionOpts?:{ifGenerationMatch?:number};
 metadata?:{contentType?:string;cacheControl?:string;contentDisposition?:string;metadata?:Record<string,string>};
}
export interface StoredObject {
 save(bytes:Buffer,options?:ObjectSaveOptions):Promise<unknown>;
 download():Promise<[Buffer,...unknown[]]>;
 getMetadata():Promise<[ObjectMetadata,...unknown[]]>;
 exists():Promise<[boolean,...unknown[]]>;
 delete(options?:{ignoreNotFound?:boolean}):Promise<unknown>;
}
export interface ObjectStore {
 file(path:string):StoredObject;
 deleteFiles(options:{prefix:string;force?:boolean}):Promise<unknown>;
}

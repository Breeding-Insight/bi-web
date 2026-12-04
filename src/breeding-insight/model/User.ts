/*
 * See the NOTICE file distributed with this work for additional information
 * regarding copyright ownership.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {Role} from "@/breeding-insight/model/Role";
import {ProgramUser} from "@/breeding-insight/model/ProgramUser";

export class User {
  id?: string;
  name?: string;
  orcid?: string;
  email?: string;
  roleId?: string;
  roleName?: string;
  programRoles?: ProgramUser[];
  inactiveProgramRoles?: ProgramUser[];
  programList?: string;

  constructor(id?:string, name?: string, orcid?: string, email?: string, role?: Role, programRoles?: ProgramUser[], inactiveProgramRoles?: ProgramUser[]) {
    this.id = id;
    this.name = name;
    this.orcid = orcid;
    this.email = email;
    if (role) {
      this.roleId = role.id;
      this.roleName = role.name;
    }
    this.programRoles = programRoles;
    this.inactiveProgramRoles = inactiveProgramRoles;
    this.programList = this.programRoles ? this.programRoles.map((x) =>  x.program ? x.program.name : '').join(", ") : "";
  }

  hasRole(roleName: string){
    return this.roleName === roleName;
  }

}
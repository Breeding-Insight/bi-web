<!--
  - See the NOTICE file distributed with this work for additional information
  - regarding copyright ownership.
  -
  - Licensed under the Apache License, Version 2.0 (the "License");
  - you may not use this file except in compliance with the License.
  - You may obtain a copy of the License at
  -
  -     http://www.apache.org/licenses/LICENSE-2.0
  -
  - Unless required by applicable law or agreed to in writing, software
  - distributed under the License is distributed on an "AS IS" BASIS,
  - WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  - See the License for the specific language governing permissions and
  - limitations under the License.
  -->

<template>
  <section id="programUserTableLabel">
    <WarningModal
      v-bind:active.sync="deactivateActive"
      v-bind:msg-title="deactivateWarningTitle"
      v-on:deactivate="deactivateActive = false"
    >
      <section>
        <p class="has-text-dark" :class="this.$modalTextClass">
          This will only remove the user's access to your program and will not affect their account.
        </p>
        <p class="has-text-dark" :class="this.$modalTextClass">
          Program-related data collected by this user will not be affected by this change.
        </p>
      </section>
      <div class="columns">
        <div class="column is-whole has-text-centered buttons">
          <button
            class="button is-danger"
            v-on:click="modalDeleteHandler()"
          >
            <strong>Yes, archive</strong>
          </button>
          <button
            class="button"
            v-on:click="deactivateActive = false"
          >
            Cancel
          </button>
        </div>
      </div>              
    </WarningModal>

    <button
      v-show="!newUserActive"
      v-if="$ability.can('create', 'ProgramUser')"
      class="button is-primary has-text-weight-bold is-pulled-right"
      v-on:click="showNewUser"
      data-testid="newUserBtn"
    >
      <span class="icon is-small">
        <PlusCircleIcon
          size="1.5x"
          aria-hidden="true"
        />
      </span>
      <span>
        New User
      </span>
    </button>

    <div class="is-clearfix"></div>

    <NewDataForm
      v-if="newUserActive"
      v-bind:row-validations="newUserValidations"
      v-bind:record.sync="newUser"
      v-bind:data-form-state="newUserFormState"
      v-on:submit="saveUser"
      v-on:cancel="cancelNewUser"
      v-on:show-error-notification="$emit('show-error-notification', $event)"
    >
      <template v-slot="validations">
        <div class="columns">
          <div class="column is-one-fourth">
            <BasicInputField
              v-model="newUser.name"
              v-bind:validations="validations.name"
              v-bind:field-name="'Name'"
              v-bind:field-help="'Full name as preferred. All Unicode special characters accepted.'"
            />
          </div>
          <div class="column is-one-fourth">
            <BasicInputField
              v-model="newUser.email"
              v-bind:validations="validations.email"
              v-bind:field-name="'Email'"
              v-bind:field-help="'New users will receive an email at this address to activate their account.'"
            />
          </div>
          <div class="column is-one-fourth">
            <BasicSelectField
              v-model="newUser.roleId"
              v-bind:validations="validations.roleId"
              v-bind:options="roles"
              v-bind:field-name="'Role'"
            />
          </div>
        </div>
      </template>
    </NewDataForm>

    <ExpandableTable
        v-bind:records.sync="users"
        v-bind:loading="this.rolesLoading || this.usersLoading"
        v-bind:row-validations="editUserValidations"
        v-bind:editable="$ability.can('update', 'ProgramUser')"
        v-bind:archivable="$ability.can('archive', 'ProgramUser')"
        v-bind:pagination="paginationController"
        v-bind:data-form-state="editUserFormState"
        v-bind:deactivate-link-text="removeUserLinkText"
        v-on:submit="updateUser($event)"
        v-on:remove="displayWarning($event)"
        v-on:show-error-notification="$emit('show-error-notification', $event)"
        backend-sorting
        v-bind:default-sort="[programUserSortFieldAsBuefy, programUserSortOrderAsBuefy]"
        v-on:sort="setSort"
    >
      <b-table-column field="data.name" label="Name" sortable v-slot="props" :th-attrs="(column) => ({scope:'col'})">
        {{ props.row.data.name }}
      </b-table-column>
      <b-table-column field="data.email" label="Email" sortable v-slot="props" :th-attrs="(column) => ({scope:'col'})">
        {{ props.row.data.email }}
      </b-table-column>
      <b-table-column field="data.roleName" label="Role" sortable v-slot="props" :th-attrs="(column) => ({scope:'col'})">
        <template v-if="rolesMap.size > 0">
          {{ getRoleName(props.row.data.roleId) }}
        </template>
      </b-table-column>

      <template v-slot:edit="{editData, validations}">
        <div class="columns">
          <div class="column is-two-fifths">
            <BasicSelectField
                v-model="editData.roleId"
                v-bind:validations="validations.roleId"
                v-bind:options="roles"
                v-bind:selected-id="editData.roleId"
                v-bind:field-name="'Role'"
            />
          </div>
        </div>
      </template>
      <template v-slot:emptyMessage>
          <p class="has-text-weight-bold">
            No program users are currently defined.
          </p>
          <p>
            You can add a user to your program from this panel. When you remove a user from your
            program, their account and membership in other programs is not affected.
          </p>
          <p>You can add, edit, and remove users from your program from this panel.</p>
      </template>
    </ExpandableTable>
  </section>
</template>

<script lang="ts">
  import {Component, Prop, Vue, Watch} from 'vue-property-decorator'
  import {PlusCircleIcon} from 'vue-feather-icons'
  import {required, email} from 'vuelidate/lib/validators'

  import WarningModal from '@/components/modals/WarningModal.vue'
  import NewDataForm from '@/components/forms/NewDataForm.vue'
  import BasicInputField from "@/components/forms/BasicInputField.vue";
  import BasicSelectField from "@/components/forms/BasicSelectField.vue";
  import {ProgramUser} from '@/breeding-insight/model/ProgramUser'
  import TableColumn from "@/components/tables/TableColumn.vue";
  import {Role} from '@/breeding-insight/model/Role'
  import {ProgramUserService} from "@/breeding-insight/service/ProgramUserService";
  import {RoleService} from "@/breeding-insight/service/RoleService";
  import { mapGetters, mapMutations } from 'vuex'
  import {Program} from "@/breeding-insight/model/Program";
  import EmptyTableMessage from "@/components/tables/EmtpyTableMessage.vue";
  import {PaginationController} from "@/breeding-insight/model/view_models/PaginationController";
  import {PaginationQuery} from "@/breeding-insight/model/PaginationQuery";
  import { User } from '@/breeding-insight/model/User';
  import {UserService} from "@/breeding-insight/service/UserService";
  import { DataFormEventBusHandler } from '@/components/forms/DataFormEventBusHandler';
  import store from "@/store";
  import {DEACTIVATE_ALL_NOTIFICATIONS, LOGIN} from "@/store/mutation-types";
  import {defineAbilityFor} from "@/config/ability";
  import ExpandableTable from '@/components/tables/expandableTable/ExpandableTable.vue';
  import {Sort, UserSort, UserSortField} from "@/breeding-insight/model/Sort";
  import {
    UPDATE_PROGRAM_USER_SORT
  } from "@/store/sorting/mutation-types";
  import {SearchRequest} from "@/breeding-insight/model/SearchRequest";
  import {FilterRequest} from "@/breeding-insight/model/FilterRequest";

@Component({
  components: { ExpandableTable, NewDataForm, BasicInputField, BasicSelectField, TableColumn,
                WarningModal, PlusCircleIcon, EmptyTableMessage
              },
  computed: {
    ...mapGetters([
      'activeProgram',
      'activeUser'
    ]),
    ...mapGetters('sorting', [
        'programUserSort',
        'programUserSortFieldAsBuefy',
        'programUserSortOrderAsBuefy'
    ])
  },
  methods: {
    ...mapMutations('sorting', {
      updateSort: UPDATE_PROGRAM_USER_SORT
    })
  }
})
export default class ProgramUsersTable extends Vue {

  private activeProgram?: Program;
  private activeUser?: User;
  public users: ProgramUser[] = [];

  private deactivateActive: boolean = false;
  private newUserActive: boolean = false;
  private deactivateWarningTitle: string = "Remove user's access to Program name?";
  private newUser = new ProgramUser();
  private roles: Array<Role> = [];

  private deleteUser?: ProgramUser;
  private rolesMap: Map<string, Role> = new Map();

  private paginationController: PaginationController = new PaginationController();

  private newUserFormState: DataFormEventBusHandler = new DataFormEventBusHandler();
  private editUserFormState: DataFormEventBusHandler = new DataFormEventBusHandler();

  private rolesLoading = true;
  private usersLoading = true;

  private programUserSort!: UserSort;
  private updateSort!: (sort: UserSort) => void;

  private removeUserLinkText: string = "Remove Access";

  newUserValidations = {
    name: {required},
    email: {required, email},
    roleId: {required}
  }

  editUserValidations = {
    roleId: {required}
  }

  mounted() {
    this.getRoles();
    this.paginationChanged();
  }

  setSort(field: string, order: string) {
    const fieldMap: any = {
      'data.email': UserSortField.Email,
      'data.name': UserSortField.Name,
      'data.roleName': UserSortField.Roles
    };
    if (field in fieldMap) {
      this.updateSort(new UserSort(fieldMap[field], Sort.orderAsBI(order)));
      this.getUsers();
    }
  }

  @Watch('paginationController', { deep: true})
  paginationChanged() {
    let currentCall = this.paginationController.currentCall
    let paginationQuery = this.paginationController.getPaginationSelections();
    if(currentCall && currentCall!.page == paginationQuery.page && currentCall!.pageSize == paginationQuery.pageSize && currentCall!.showAll == paginationQuery.showAll) {
      return;
    }
    this.updatePagination();
    this.getUsers();
  }

  updatePagination() {
    let paginationQuery: PaginationQuery = this.paginationController.getPaginationSelections();
    this.paginationController.setCurrentCall(paginationQuery);
  }

  getUsers() {
    this.usersLoading = true;
    ProgramUserService.getAll(this.activeProgram!.id!, this.paginationController.currentCall, this.programUserSort).then(([programUsers, metadata]) => {
      if (this.paginationController.matchesCurrentRequest(metadata.pagination)){
        this.users = programUsers;
        this.paginationController.setPaginationInfo(metadata.pagination);
      }
    }).catch((error) => {
      // Display error that users cannot be loaded
      this.$emit('show-error-notification', 'Error while trying to load program users');
      throw error;
    }).finally(() => this.usersLoading = false);
  }

  getRoles() {

    RoleService.getAll().then(([roles, metadata]) => {
      this.roles = roles;
      for (const role of this.roles){
        // reassign so vue picks up changes
        this.rolesMap = new Map(this.rolesMap.set(role.id!, role));
      }
    }).catch((error) => {
      // Display error that users cannot be loaded
      this.$emit('show-error-notification', 'Error while trying to load roles');
      throw error;
    }).finally(() => this.rolesLoading = false);

  }

  updateUser(updatedUser: ProgramUser) {

    ProgramUserService.update(updatedUser).then((user: any) : any => {
      this.getUsers();
      this.$emit('show-success-notification', 'Success! ' + user.name + ' updated.');
      if(user.email === this.activeUser!.email) return UserService.getUserInfo();
        else return;
    }).then((user: any) => {
      if (user) {
        store.commit(LOGIN, user);
        const { rules } = defineAbilityFor(store.state.user, store.state.program);
        Vue.prototype.$ability.update(rules);
      }
    }).catch((error) => {
      this.$emit('show-error-notification', error['errorMessage']);
    }).finally(() => this.editUserFormState.bus.$emit(DataFormEventBusHandler.SAVE_COMPLETE_EVENT));

  }

  async saveUser() {

    this.newUser.program = this.activeProgram;

    try {
      this.newUser = await this.checkExistingUserByEmail(this.newUser);
    } catch (err) {
      this.$emit('show-error-notification', err);
      this.newUserFormState.bus.$emit(DataFormEventBusHandler.SAVE_COMPLETE_EVENT);
      return;
    }

    // if we found a system user by email in checkExistingUserByEmail then system user exists
    const systemUserExisted = this.newUser.id !== undefined;

    if (systemUserExisted) {
      //If the user is an inactive user in the program, need to re-activate through PUT instead
      if (this.newUser.active === false){
        //TODO retrieve user name so update message is correct
        //this.newUser.name = "something";
        this.updateUser(this.newUser);

        //Ensure new user form closes
        this.newUser = new ProgramUser();
        this.newUserActive = false;

        this.newUserFormState.bus.$emit(DataFormEventBusHandler.SAVE_COMPLETE_EVENT);
        return;
      }
    }

    ProgramUserService.create(this.newUser).then((user: ProgramUser) => {
      this.paginationController.updatePage(1);
      this.paginationController.updateOnAdd();
      this.getUsers();

      // See if the user already existed
      if (systemUserExisted) {
        this.$emit('show-success-notification', 'Success! Existing user ' + user.name + ' added to program.');
      } else {
        this.$emit('show-success-notification', 'Success! ' + this.newUser.name + ' added.');
      }

      if(this.newUser.email === this.activeUser!.email) this.updateActiveUser();

      this.newUser = new ProgramUser();
      this.newUserActive = false;
    }).catch((error) => {
      this.$emit('show-error-notification', error.errorMessage);
      this.getUsers();
    }).finally(() => this.newUserFormState.bus.$emit(DataFormEventBusHandler.SAVE_COMPLETE_EVENT))

  }

  async updateActiveUser() {
    const user = await UserService.getUserInfo();
    store.commit(LOGIN, user);
    const { rules } = defineAbilityFor(store.state.user, store.state.program);
    Vue.prototype.$ability.update(rules);
  }

  //TODO: Do we still want this since orcid entry is removed?
  async checkExistingUserByEmail(user: ProgramUser): Promise<ProgramUser> {
    user.id = undefined;
    // api call to check if user exists for email
    // this was done on front-end before because we didn't have search endpoint at the time
    const filter = new FilterRequest('email', user.email);
    const request = new SearchRequest(filter);

    try {
      const [users, metadata] = await UserService.search(request);
      // email exists
      if (users.length === 1) {
        user.id = users[0].id;
        //Assess if user already has an inactive role in the program
        if (users[0].inactiveProgramRoles.length > 0 && this.activeProgram) {
          let tester = users[0].inactiveProgramRoles.filter(x => x.program.id == this.activeProgram.id);
          if (tester.length > 0) {
            user.active = tester[0].active;
          }
        }
      }
    } catch (error) {
      // Display error that users cannot be loaded
      this.$emit('show-error-notification', 'Error while trying to load system users');
      throw error;
    }


    return user;
  }

  getSystemUserById(user: ProgramUser): User | undefined {

    UserService.getById(user.id).then(([users, metadata]) => {
      if (users.length === 1) {
        return users[0];
      }
    }).catch((error) => {
      // Display error that users cannot be loaded
      this.$emit('show-error-notification', 'Error while trying to load system user');
      throw error;
    });

    return undefined;
  }

  cancelNewUser() {
    this.newUser = new ProgramUser();
    this.newUserActive = false;
  }
  showNewUser() {
    this.newUserActive = true;
    this.$store.commit(DEACTIVATE_ALL_NOTIFICATIONS);
  }


  displayWarning(user: ProgramUser) {

    if (user){
      this.deleteUser = user;
      this.deactivateWarningTitle = "Remove " + user.name + " from program " + this.activeProgram!.name + "?";
      this.deactivateActive = true;
    } else {
      Vue.$log.error('Could not find object to delete')
    }
  }

  modalDeleteHandler() {
    this.deactivateActive = false;

    if (this.deleteUser) {
      if (this.deleteUser.id) {
        if (this.deleteUser.name) {
          const deleteId: string = this.deleteUser.id;
          const deleteName: string = this.deleteUser.name;
          ProgramUserService.delete(this.activeProgram!.id!, deleteId).then(() => {
            this.getUsers();
            this.$emit('show-success-notification', `${deleteName} removed from program`);
            if (deleteId === this.activeUser!.id) {
              this.$router.push({name: 'program-selection'});
            }
          }).catch(() => {
            this.$emit('show-error-notification', `Unable to remove user, ${deleteName}.`);
          })
          return;
        }
      }
    }

    this.$emit('show-error-notification', `Unable to remove user`);

  }

  getRoleName(id: string): string | undefined {
    return this.rolesMap.get(id)!.name;
  }

}

</script>

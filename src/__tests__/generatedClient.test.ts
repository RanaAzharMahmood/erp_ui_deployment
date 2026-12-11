import { describe, expect, it, vi } from 'vitest'
import * as api from '../generated/api/api'

const login = { email: 'qa@example.test', password: 'fixture-password' }
const category = { categoryName: 'Fuel' }
const company = { name: 'QA Company' }
const movement = {
  itemId: 1, quantity: 2, referenceId: 'INV-1',
  movementType: api.CreateInventoryMovementRequest.MovementTypeEnum.IN,
  referenceType: api.CreateInventoryMovementRequest.ReferenceTypeEnum.Adjustment,
}
const item = {
  itemName: 'Diesel', categoryId: 1, unitPrice: 2, purchasePrice: 2, salePrice: 3,
  taxRate: 0, unitOfMeasure: 'L', openingStock: 0, currentStock: 0,
}
const tax = { entityType: api.CreateTaxDetailRequest.EntityTypeEnum.Customer, entityId: '17' }
const user = { fullName: 'QA User', email: 'qa@example.test', password: 'fixture-password', roleId: 3 }

// Exercise the generated request builders without making network calls.
const clients = {
  auth: api.AuthApiFetchParamCreator(),
  health: api.HealthApiFetchParamCreator(),
  categories: api.CategoriesApiFetchParamCreator(),
  companies: api.CompaniesApiFetchParamCreator(),
  movements: api.InventoryMovementsApiFetchParamCreator(),
  items: api.ItemsApiFetchParamCreator(),
  taxes: api.TaxDetailsApiFetchParamCreator(),
  users: api.UsersApiFetchParamCreator(),
}

type RequestCase = [string, string, () => api.FetchArgs, object?]
const cases: RequestCase[] = [
  ['POST', 'auth/login', () => clients.auth.v1ApiAuthLoginPost(login), login],
  ['GET', 'health', () => clients.health.v1ApiHealthGet()],
  ['GET', 'categories?isActive=true&companyId=7', () => clients.categories.v1ApiCategoriesGet(true, 7)],
  ['GET', 'categories/17', () => clients.categories.v1ApiCategoriesIdGet(17)],
  ['POST', 'categories', () => clients.categories.v1ApiCategoriesPost(category), category],
  ['PUT', 'categories/17', () => clients.categories.v1ApiCategoriesIdPut(category, 17), category],
  ['DELETE', 'categories/17', () => clients.categories.v1ApiCategoriesIdDelete(17)],
  ['GET', 'companies?isActive=true', () => clients.companies.v1ApiCompaniesGet(true)],
  ['GET', 'companies/17', () => clients.companies.v1ApiCompaniesIdGet(17)],
  ['POST', 'companies', () => clients.companies.v1ApiCompaniesPost(company), company],
  ['PUT', 'companies/17', () => clients.companies.v1ApiCompaniesIdPut(company, 17), company],
  ['DELETE', 'companies/17', () => clients.companies.v1ApiCompaniesIdDelete(17)],
  ['GET', 'inventory-movements?itemId=1&movementType=IN&referenceType=Adjustment&referenceId=INV-1', () => clients.movements.v1ApiInventoryMovementsGet(1, 'IN', 'Adjustment', 'INV-1')],
  ['GET', 'inventory-movements/17', () => clients.movements.v1ApiInventoryMovementsIdGet(17)],
  ['POST', 'inventory-movements', () => clients.movements.v1ApiInventoryMovementsPost(movement), movement],
  ['PUT', 'inventory-movements/17', () => clients.movements.v1ApiInventoryMovementsIdPut({ quantity: 5 }, 17), { quantity: 5 }],
  ['DELETE', 'inventory-movements/17', () => clients.movements.v1ApiInventoryMovementsIdDelete(17)],
  ['GET', 'items?isActive=true&categoryId=1&companyId=7', () => clients.items.v1ApiItemsGet(true, 1, 7)],
  ['GET', 'items/17', () => clients.items.v1ApiItemsIdGet(17)],
  ['POST', 'items', () => clients.items.v1ApiItemsPost(item), item],
  ['PUT', 'items/17', () => clients.items.v1ApiItemsIdPut(item, 17), item],
  ['DELETE', 'items/17', () => clients.items.v1ApiItemsIdDelete(17)],
  ['GET', 'tax-details?entityType=customer&entityId=17', () => clients.taxes.v1ApiTaxDetailsGet('customer', '17')],
  ['GET', 'tax-details/17', () => clients.taxes.v1ApiTaxDetailsIdGet(17)],
  ['POST', 'tax-details', () => clients.taxes.v1ApiTaxDetailsPost(tax), tax],
  ['PUT', 'tax-details/17', () => clients.taxes.v1ApiTaxDetailsIdPut({ ntn: '123' }, 17), { ntn: '123' }],
  ['DELETE', 'tax-details/17', () => clients.taxes.v1ApiTaxDetailsIdDelete(17)],
  ['GET', 'users?isActive=true', () => clients.users.v1ApiUsersGet(true)],
  ['GET', 'users/17', () => clients.users.v1ApiUsersIdGet(17)],
  ['POST', 'users', () => clients.users.v1ApiUsersPost(user), user],
  ['PUT', 'users/17', () => clients.users.v1ApiUsersIdPut({ fullName: 'Updated User' }, 17), { fullName: 'Updated User' }],
  ['DELETE', 'users/17', () => clients.users.v1ApiUsersIdDelete(17)],
  ['GET', 'tax-details/by-entity?entityType=customer&entityId=17', () => clients.taxes.v1ApiTaxDetailsByEntityGet('customer', '17')],
]
describe('generated API request contracts', () => {
  it.each(cases)('%s %s', (method, path, build, body) => {
    const request = build()
    expect(request.url).toBe('/v1/api/' + path)
    expect(request.options.method).toBe(method)
    if (body) {
      expect(request.options.headers['Content-Type']).toBe('application/json')
      expect(JSON.parse(request.options.body)).toEqual(body)
    }
  })

  it('passes the session token and returns the parsed response', async () => {
    const payload = { success: true, data: [{ id: 1, categoryName: 'Fuel' }] }
    const transport = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload)))
    const client = new api.CategoriesApi({ accessToken: 'test-token' }, 'https://erp.test', transport)
    await expect(client.v1ApiCategoriesGet(true, 7)).resolves.toEqual(payload)
    expect(transport).toHaveBeenCalledWith('https://erp.test/v1/api/categories?isActive=true&companyId=7',
      expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }))
  })
})

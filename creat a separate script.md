// existing 

create a separate script.js with today Date,
refer query.md for events available items.
here i am going to test a user with test events, allow me select user id in the UI and able to get copied the script
make the user to buy each item one by one, like a complete transaction.
send hashed_user_id with data layer object, example 
{
    "event": "view_add_learning_materials",
    "hashed_user_id": "b140 a140",
    ...
}
then i will grab it from GA variables, and send to GA4 --> will be stored in Custom dimension

The user id's are
b140 a140
b141 a141
b142 a142
b143 a143

// new amendment
on gtm-mock-generator/public/test-users.html

update this to configure how many abandoned transactions, how many transactions abandoned at which step, how many transactions failure, and how many succeed